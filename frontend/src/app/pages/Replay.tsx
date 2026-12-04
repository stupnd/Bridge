/**
 * Admin: replay a recorded sample from the team's Supabase dataset into the 3D hand.
 * Frames go through the same path as live glove packets (SensorContext.emit), so the
 * hand, the motion filter and anything else listening see exactly what they'd see live.
 *
 * Finger curl uses, by default, the calibration recorded with the sample's own session:
 * every session was calibrated separately, and one glove fitting's "straight" can be another's
 * "half bent". A finger whose recorded calibration is unusable (reading 0, or no range) uses
 * the dataset range instead. The dataset range can also be used for every finger: per finger,
 * the 99th percentile of raw readings is "open" and the 1st is "fist" (bent fingers read lower).
 * Percentiles, not the true max/min, because single glitch frames (a sensor saturating at
 * ~4095 or dropping toward 0) would otherwise stretch the range until everything looks bent.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ListVideo, Pause, Play, Repeat, RotateCcw, Square, Star } from "lucide-react";
import { useSensor, type ReplayFrame } from "../context/SensorContext";
import { Button, Card, EmptyState, Page, PageHeader, Segmented } from "../components/common";
import { fetchTeamData } from "../lib/teamRecordings";
import type { CollectSample } from "../lib/collectData";
import type { FlexCalibration } from "../lib/imu";
import { FINGERS } from "../lib/fingers";
import { estimateMounts } from "../lib/mountEstimate";
import {
  defaultSignDescription,
  FINGER_DIRECTIONS,
  isSignEdited,
  LOCATION_LABELS,
  PALM_DIRECTIONS,
  saveSignDescription,
  signDescription,
  type SignDescription,
} from "../lib/signPoses";
import { handName, type Hand } from "../lib/hands";
import type { HandView, LiveHandHandle } from "../components/hand3d/LiveHand";
import SignAnimator from "../components/SignAnimator";
import type { ScriptPose } from "../lib/signScripts";

const LiveHand = lazy(() => import("../components/hand3d/LiveHand"));

/** A recording, with the calibration its session recorded (when known). */
type ReplaySample = CollectSample & { session_calibration?: FlexCalibration };

const OPEN_PERCENTILE = 0.99;
const FIST_PERCENTILE = 0.01;
/** A finger whose open and fist readings are closer than this has no usable range. */
const MIN_RANGE = 80;

/** Per finger: the 99th percentile of non-zero raw readings (open) and the 1st (fist), over `samples`. */
export function datasetCalibration(samples: CollectSample[]): FlexCalibration | null {
  const values: number[][] = [[], [], [], [], []];
  for (const s of samples) for (const f of s.frames) for (let i = 0; i < 5; i++) if (f.raw?.[i] > 0) values[i].push(f.raw[i]);
  if (values.some((v) => !v.length)) return null;
  const at = (v: number[], p: number) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
  for (const v of values) v.sort((a, b) => a - b);
  return { open: values.map((v) => at(v, OPEN_PERCENTILE)), closed: values.map((v) => at(v, FIST_PERCENTILE)) };
}

const VIEWS: { value: HandView; label: string }[] = [
  { value: "body", label: "Body" },
  { value: "hand", label: "Hand" },
];

type CalibrationMode = "session" | "dataset";
const CALIBRATION_MODES: { value: CalibrationMode; label: string }[] = [
  { value: "session", label: "Recorded calibration" },
  { value: "dataset", label: "Dataset range" },
];

/** The session's calibration, with any unusable finger filled in from the dataset range. Also says which fingers were filled. */
function sessionCalibration(sample: ReplaySample, dataset: FlexCalibration | null): { calibration: FlexCalibration | null; filled: number[] } {
  const own = sample.session_calibration;
  if (!own) return { calibration: dataset, filled: [0, 1, 2, 3, 4] };
  const filled: number[] = [];
  const open = [...own.open];
  const closed = [...own.closed];
  for (let i = 0; i < 5; i++) {
    const usable = open[i] > 0 && closed[i] > 0 && Math.abs(open[i] - closed[i]) >= MIN_RANGE;
    if (usable || !dataset) continue;
    open[i] = dataset.open[i];
    closed[i] = dataset.closed[i];
    filled.push(i);
  }
  return { calibration: { open, closed }, filled };
}

/** Team dataset: attach each recording's session calibration (the session's own glove, or its second glove). */
async function fetchTeam(): Promise<ReplaySample[]> {
  const d = await fetchTeamData();
  const sessions = new Map(d.sessions.map((s) => [s.session_id, s]));
  return d.samples.map((s) => {
    const ses = sessions.get(s.session_id);
    const c = ses && (ses.hand === s.hand ? { open: ses.open, closed: ses.closed } : ses.other);
    return { ...s, session_calibration: c ?? undefined };
  });
}

const toReplayFrames = (s: CollectSample): ReplayFrame[] =>
  s.frames.map((f) => ({ t: f.t_ms, fingers: f.raw, imu: f.imu }));

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/**
 * Where recordings come from. "local" reads ../data_collected/raw through the dev server
 * (frontend/localRecordings.ts), so it only exists under `npm run dev`.
 */
type Source = "local" | "team";
const LOCAL_AVAILABLE = import.meta.env.DEV;
const SOURCES: { value: Source; label: string }[] = [
  { value: "local", label: "Local files" },
  { value: "team", label: "Team dataset" },
];

async function fetchLocal(): Promise<ReplaySample[]> {
  const res = await fetch("/__local-recordings.json");
  if (!res.ok) throw new Error(`the dev server couldn't read data_collected/raw (${res.status})`);
  return (await res.json()).samples as ReplaySample[];
}

/** The take marked as the best (most accurate) one for each sign, saved in this browser. */
const BEST_KEY = "bridge-replay-best-takes";
function loadBest(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/** Camera clips of takes (dev server only): sample id → file and where the take starts in it. */
type VideoIndex = Record<string, { file: string; offset_ms: number }>;

/**
 * A take's camera clip, kept in step with the replay: it seeks to the same moment and plays and
 * pauses with it. Mirrored, like the 3D hand, so left and right match.
 */
function TakeVideo({ src, offsetMs, position, playing }: { src: string; offsetMs: number; position: number; playing: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const target = (offsetMs + position) / 1000;
    if (playing) {
      if (Math.abs(v.currentTime - target) > 0.25) v.currentTime = target;
      if (v.paused) void v.play().catch(() => {});
    } else {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - target) > 0.04) v.currentTime = target;
    }
  }, [offsetMs, position, playing]);
  return <video ref={ref} src={src} muted playsInline preload="auto" className="h-full w-full -scale-x-100 object-cover" />;
}

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; samples: ReplaySample[] };

export default function Replay() {
  const { replay, startReplay, setReplayPlaying, setReplayLoop, stopReplay } = useSensor();
  const [source, setSource] = useState<Source>(LOCAL_AVAILABLE ? "local" : "team");
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [label, setLabel] = useState("");
  const [sampleId, setSampleId] = useState("");
  const [loop, setLoop] = useState(true);
  /** Playing every take of the sign, one after another (Loop then repeats the whole set). */
  const [playAll, setPlayAll] = useState(false);
  /** Start the selected take as soon as its calibration is ready (the next take in "play all"). */
  const autostart = useRef(false);
  /** Bumped when the sign's description is corrected, to replay the take from the top in the new pose. */
  const [poseVersion, setPoseVersion] = useState(0);
  /** The sign animator: while on, the hand shows the hand-made animation instead of a recording. */
  const script = useRef<ScriptPose | null>(null);
  const [animating, setAnimatingState] = useState(false);
  function setAnimating(on: boolean) {
    setAnimatingState(on);
    if (on) {
      setPlayAll(false);
      stopReplay();
    }
  }
  /** Sign → the sample id marked as its best take. */
  const [best, setBest] = useState<Record<string, string>>(loadBest);
  function markBest(l: string, id: string | null) {
    setBest((b) => {
      const next = { ...b };
      if (id) next[l] = id;
      else delete next[l];
      localStorage.setItem(BEST_KEY, JSON.stringify(next));
      return next;
    });
  }
  const [calibrationMode, setCalibrationMode] = useState<CalibrationMode>("session");
  const [view, setView] = useState<HandView>("body");
  const hand = useRef<LiveHandHandle>(null);

  useEffect(() => {
    let cancelled = false;
    setLoad({ status: "loading" });
    setLabel("");
    setSampleId("");
    stopReplay();
    (source === "local" ? fetchLocal() : fetchTeam()).then(
      (all) => !cancelled && setLoad({ status: "ready", samples: all.filter((s) => s.frames?.length > 1) }),
      (err) => !cancelled && setLoad({ status: "error", message: String(err?.message ?? err) }),
    );
    return () => {
      cancelled = true;
    };
  }, [source]); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the page hands the stream back to the live glove.
  useEffect(() => () => stopReplay(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const samples = load.status === "ready" ? load.samples : [];
  const [videos, setVideos] = useState<VideoIndex>({});
  useEffect(() => {
    if (!LOCAL_AVAILABLE) return;
    fetch("/__local-video/index.json")
      .then((r) => (r.ok ? r.json() : {}))
      .then(setVideos, () => {});
  }, [load.status]);
  const labels = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of samples) counts.set(s.label, (counts.get(s.label) ?? 0) + 1);
    return [...counts.entries()].sort(([a], [b]) => (a.length - b.length) || a.localeCompare(b));
  }, [samples]);
  // The best take first, then the rest in recording order.
  const takes = useMemo(
    () => samples.filter((s) => s.label === label).sort((a, b) => Number(b.sample_id === best[label]) - Number(a.sample_id === best[label])),
    [samples, label, best],
  );
  const isBest = !!sampleId && best[label] === sampleId;
  const sample = takes.find((s) => s.sample_id === sampleId) ?? null;

  // Each glove has its own sensors, so the range comes from that glove's recordings only.
  const calibrations = useMemo(() => {
    const byHand: Partial<Record<Hand, FlexCalibration | null>> = {};
    for (const h of ["L", "R"] as Hand[]) byHand[h] = datasetCalibration(samples.filter((s) => s.hand === h));
    return byHand;
  }, [samples]);
  const datasetRange = sample ? calibrations[sample.hand] ?? null : null;
  const video = sample ? videos[sample.sample_id.split("|")[0].toLowerCase()] : undefined;
  // How the motion sensor sat on the glove in each session (it was remounted between some).
  const mounts = useMemo(() => estimateMounts(samples), [samples]);
  const mount = sample ? mounts.get(sample.session_id) : undefined;
  /** Share of the take's frames with motion-sensor data (it dropped out in some sessions). */
  const imuShare = sample ? sample.frames.filter((f) => f.imu?.[0] || f.imu?.[1] || f.imu?.[2]).length / sample.frames.length : 1;
  const { calibration, filled } = !sample
    ? { calibration: null, filled: [] as number[] }
    : calibrationMode === "dataset"
      ? { calibration: datasetRange, filled: [] as number[] }
      : sessionCalibration(sample, datasetRange);

  // "Play all": when a take finishes, move on to the next one.
  const takeIndex = takes.findIndex((s) => s.sample_id === sampleId);
  const finished = replay.active && !replay.playing && replay.duration > 0 && replay.position >= replay.duration;
  useEffect(() => {
    if (!playAll || !finished) return;
    const next = takeIndex + 1 < takes.length ? takeIndex + 1 : loop ? 0 : -1;
    if (next < 0) {
      setPlayAll(false);
      return;
    }
    // Straight into the next take (no stop in between, so the hand doesn't drop to idle).
    autostart.current = true;
    setSampleId(takes[next].sample_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, playAll]);

  useEffect(() => {
    if (!autostart.current || !sample || !calibration) return;
    autostart.current = false;
    startReplay(toReplayFrames(sample), calibration, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample, calibration]);

  function startAll() {
    setAnimatingState(false);
    if (!takes.length) return;
    setPlayAll(true);
    autostart.current = true;
    if (sampleId === takes[0].sample_id) {
      // Already selected: the effect above won't see a change, so start it here.
      autostart.current = false;
      if (sample && calibration) {
        startReplay(toReplayFrames(sample), calibration, false);
      }
    } else setSampleId(takes[0].sample_id);
  }

  function editSign(next: SignDescription | null) {
    if (!label) return;
    const before = signDescription(label);
    saveSignDescription(label, next);
    const after = signDescription(label);
    setPoseVersion((v) => v + 1);
    // Where and how the hand starts changed: play the take again from the start in the new pose.
    const moved = before.location !== after.location || before.fingers !== after.fingers || before.palm !== after.palm;
    if (moved && replay.active && sample && calibration) startReplay(toReplayFrames(sample), calibration, playAll ? false : loop);
  }

  function stop() {
    setPlayAll(false);
    stopReplay();
  }

  function pickCalibrationMode(next: CalibrationMode) {
    setCalibrationMode(next);
    stop();
  }

  function pickLabel(next: string) {
    setPlayAll(false);
    setAnimatingState(false);
    setLabel(next);
    // Open on the best take, if one is marked.
    const first = samples.find((s) => s.sample_id === best[next]) ?? samples.find((s) => s.label === next);
    setSampleId(first?.sample_id ?? "");
    stopReplay();
  }

  function play() {
    setAnimatingState(false);
    if (!sample || !calibration) return;
    if (replay.active) setReplayPlaying(true);
    else startReplay(toReplayFrames(sample), calibration, loop);
  }

  function pickSample(id: string) {
    setPlayAll(false);
    setSampleId(id);
    stopReplay();
  }

  function toggleLoop() {
    setLoop((l) => !l);
    // In "play all", each take plays once and Loop repeats the whole set.
    if (!playAll) setReplayLoop(!loop);
  }

  const select =
    "h-10 w-full rounded-[var(--radius-control)] border border-hairline bg-surface px-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-[var(--focus)]";

  return (
    <Page width="max-w-6xl">
      <PageHeader
        title="Replay"
        description="Play a recorded sample into the 3D hand, through the same path as live glove data."
        action={LOCAL_AVAILABLE && <Segmented label="Recordings from" options={SOURCES} value={source} onChange={setSource} />}
      />

      {load.status === "loading" && (
        <p className="text-ink-muted">{source === "local" ? "Reading data_collected/raw…" : "Loading the team's recordings…"}</p>
      )}
      {load.status === "error" && (
        <EmptyState
          title="Couldn't load recordings"
          body={source === "local" ? `Check data_collected/raw. (${load.message})` : `Only team members can read the dataset. (${load.message})`}
        />
      )}

      {load.status === "ready" && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6">
          <section className="relative h-[440px] overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-[radial-gradient(ellipse_at_50%_40%,var(--surface)_0%,var(--wash)_100%)] lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)] lg:min-h-[520px] lg:self-start">
            <Suspense fallback={null}>
              <LiveHand
                ref={hand}
                className="absolute inset-0"
                hand={sample?.hand}
                sign={label || undefined}
                script={script}
                mount={mount}
                view={view}
                resetKey={replay.active ? `${sampleId}|${poseVersion}` : "idle"}
              />
            </Suspense>
            <div className="absolute top-4 right-4">
              <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
            </div>
            {video && !animating && (
              <div className="absolute right-4 bottom-4 aspect-video w-[42%] overflow-hidden rounded-[var(--radius-control)] border border-hairline bg-ink shadow-lg">
                <TakeVideo
                  src={`/__local-video/${encodeURIComponent(video.file)}`}
                  offsetMs={video.offset_ms}
                  position={replay.active ? replay.position : 0}
                  playing={replay.active && replay.playing}
                />
                <span className="absolute top-1.5 left-1.5 rounded bg-ink/70 px-1.5 py-0.5 text-[11px] font-semibold text-surface">Camera</span>
              </div>
            )}
            {sample && imuShare < 0.5 && (
              <p className="absolute top-4 left-4 max-w-[16rem] rounded-[var(--radius-control)] bg-warn-wash px-3 py-2 text-xs font-semibold text-warn">
                The motion sensor wasn't sending data in this take, so the hand holds the sign's usual starting pose.
              </p>
            )}
            {replay.active && (
              <div className="absolute bottom-4 left-4">
                <Button variant="secondary" size="sm" onClick={() => hand.current?.resetPosition()} title="Use the hand's current angle as upright">
                  <RotateCcw className="h-4 w-4" aria-hidden /> Reset position
                </Button>
              </div>
            )}
          </section>

          <div className="flex min-w-0 flex-col gap-5">
            <Card
              title="Sample"
              description={`${samples.length} recordings, ${labels.length} signs, from ${source === "local" ? "data_collected/raw" : "Supabase"}.`}
            >
              <div className="grid gap-3">
                <label className="grid gap-1.5 text-sm font-semibold text-ink">
                  Sign
                  <select className={select} value={label} onChange={(e) => pickLabel(e.target.value)}>
                    <option value="" disabled>Choose a letter or word…</option>
                    {labels.map(([l, n]) => (
                      <option key={l} value={l}>{l} ({n}){best[l] ? " ★" : ""}</option>
                    ))}
                  </select>
                </label>
                {label && (
                  <label className="grid gap-1.5 text-sm font-semibold text-ink">
                    Take
                    <select className={select} value={sampleId} onChange={(e) => pickSample(e.target.value)}>
                      {takes.map((s) => (
                        <option key={s.sample_id} value={s.sample_id}>
                          {best[label] === s.sample_id ? "★ Best · " : ""}
                          {videos[s.sample_id.split("|")[0].toLowerCase()] ? "🎥 " : ""}
                          {s.participant_id || "?"} · rep {s.rep} · {handName(s.hand)} glove · {seconds(s.frames[s.frames.length - 1].t_ms)} ·{" "}
                          {new Date(s.recorded_at).toLocaleDateString()}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {replay.playing ? (
                  <Button onClick={() => setReplayPlaying(false)}>
                    <Pause className="h-4 w-4" aria-hidden /> Pause
                  </Button>
                ) : (
                  <Button onClick={play} disabled={!sample || !calibration}>
                    <Play className="h-4 w-4" aria-hidden /> Play
                  </Button>
                )}
                <Button variant={loop ? "primary" : "secondary"} onClick={toggleLoop} aria-pressed={loop}>
                  <Repeat className="h-4 w-4" aria-hidden /> Loop {loop ? "on" : "off"}
                </Button>
                <Button
                  variant={isBest ? "primary" : "secondary"}
                  onClick={() => markBest(label, isBest ? null : sampleId)}
                  disabled={!sample}
                  aria-pressed={isBest}
                  title={isBest ? "Unmark this take" : "Mark this take as the most accurate one for this sign"}
                >
                  <Star className={isBest ? "h-4 w-4 fill-current" : "h-4 w-4"} aria-hidden /> {isBest ? "Best take" : "Mark best"}
                </Button>
                <Button
                  variant={playAll ? "primary" : "secondary"}
                  onClick={startAll}
                  disabled={takes.length < 2 || !calibration}
                  aria-pressed={playAll}
                  title="Play every take of this sign, one after another"
                >
                  <ListVideo className="h-4 w-4" aria-hidden /> Play all {takes.length > 1 ? takes.length : ""}
                </Button>
                <Button variant="ghost" onClick={stop} disabled={!replay.active && !playAll}>
                  <Square className="h-4 w-4" aria-hidden /> Stop
                </Button>
              </div>

              <div className="mt-5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-wash" aria-hidden>
                  <div
                    className="h-full origin-left rounded-full bg-ink"
                    style={{ transform: `scaleX(${replay.duration ? replay.position / replay.duration : 0})` }}
                  />
                </div>
                <p className="mt-2 text-sm tabular text-ink-muted">
                  {replay.active
                    ? `${playAll ? `Take ${takeIndex + 1} of ${takes.length} · ` : ""}${seconds(replay.position)} / ${seconds(replay.duration)}`
                    : "Not playing. The live glove (if connected) drives the hand."}
                </p>
              </div>
            </Card>

            {label && (
              <SignAnimator
                key={`anim|${label}`}
                label={label}
                script={script}
                active={animating}
                onActiveChange={setAnimating}
              />
            )}

            {label && (
              <SignEditor
                label={label}
                description={signDescription(label)}
                edited={isSignEdited(label)}
                onChange={editSign}
                key={`${label}|${poseVersion}`}
              />
            )}

            {sample && (
              <Card
                title="Curl range"
                description={
                  calibrationMode === "session"
                    ? sample.session_calibration
                      ? "The open-hand and fist readings recorded with this take's session."
                      : "This take's session has no recorded calibration, so the dataset range is used."
                    : `1st to 99th percentile of every ${handName(sample.hand)}-glove reading (zeros skipped), so single glitch frames don't stretch the range.`
                }
              >
                <Segmented label="Calibration" options={CALIBRATION_MODES} value={calibrationMode} onChange={pickCalibrationMode} />
                {calibration ? (
                  <div className="mt-4">
                  <table className="w-full text-sm tabular">
                    <thead>
                      <tr className="text-left text-ink-muted">
                        <th className="py-1 font-semibold">Finger</th>
                        <th className="py-1 font-semibold">Open</th>
                        <th className="py-1 font-semibold">Fist</th>
                      </tr>
                    </thead>
                    <tbody>
                      {FINGERS.map((f, i) => (
                        <tr key={f.key} className="border-t border-hairline">
                          <td className="py-1.5 font-semibold text-ink">
                            {f.name}
                            {filled.includes(i) && calibrationMode === "session" && sample.session_calibration && (
                              <span className="ml-1.5 text-xs font-normal text-warn">dataset range (recorded one unusable)</span>
                            )}
                          </td>
                          <td className="py-1.5 text-ink">{calibration.open[i]}</td>
                          <td className="py-1.5 text-ink">{calibration.closed[i]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted">This glove's recordings have no usable finger readings.</p>
                )}
              </Card>
            )}
          </div>
        </div>
      )}
    </Page>
  );
}

/**
 * "How this sign is made": where it's signed, which way the fingers point and the palm faces
 * at the start, and the movement. Fix it here when the 3D hand starts a sign wrong; the
 * recording still drives everything after the start.
 */
function SignEditor({ label, description, edited, onChange }: {
  label: string;
  description: SignDescription;
  edited: boolean;
  onChange: (d: SignDescription | null) => void;
}) {
  const [movement, setMovement] = useState(description.movement);
  const select =
    "h-10 w-full rounded-[var(--radius-control)] border border-hairline bg-surface px-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-[var(--focus)]";
  const set = (patch: Partial<SignDescription>) => onChange({ ...description, movement, ...patch });
  return (
    <Card
      title={`How ${label} is made`}
      description="Where the sign is made and how the hand starts. Fix it here if the 3D hand starts this sign wrong; the recording drives the movement after that. Saved in this browser."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="grid gap-1.5 text-sm font-semibold text-ink">
          Where
          <select className={select} value={description.location} onChange={(e) => set({ location: e.target.value as SignDescription["location"] })}>
            {Object.entries(LOCATION_LABELS).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-ink">
          Fingers point
          <select className={select} value={description.fingers} onChange={(e) => set({ fingers: e.target.value as SignDescription["fingers"] })}>
            {Object.entries(FINGER_DIRECTIONS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-ink">
          Palm faces
          <select className={select} value={description.palm} onChange={(e) => set({ palm: e.target.value as SignDescription["palm"] })}>
            {Object.entries(PALM_DIRECTIONS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-4 grid gap-1.5 text-sm font-semibold text-ink">
        Movement
        <textarea
          className="min-h-[4.5rem] w-full rounded-[var(--radius-control)] border border-hairline bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-[var(--focus)]"
          value={movement}
          placeholder="e.g. Flat hand circles on the chest."
          onChange={(e) => setMovement(e.target.value)}
          onBlur={() => movement !== description.movement && set({})}
        />
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => onChange(null)} disabled={!edited}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Back to default
        </Button>
        <p className="text-sm text-ink-muted">
          {edited
            ? `Your version. Default: ${LOCATION_LABELS[defaultSignDescription(label).location].toLowerCase()}, fingers ${FINGER_DIRECTIONS[defaultSignDescription(label).fingers].label.toLowerCase()}, palm ${PALM_DIRECTIONS[defaultSignDescription(label).palm].label.toLowerCase()}.`
            : "The built-in description, from ASL dictionaries."}
        </p>
      </div>
    </Card>
  );
}

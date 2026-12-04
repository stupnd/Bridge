import { useState, useRef, useEffect, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AlertTriangle, Bluetooth, Check, Download, Info, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { Button, Card, HandSetupPicker, Segmented, StatusDot } from "./common";
import HandDiagram from "./HandDiagram";
import { FINGERS, fingerTint } from "../lib/fingers";
import { rawToBendNormalized, rawToBendUncalibrated } from "../lib/flexCalibrationStorage";
import { useSensor, type SensorFrame, type SubscribeFn } from "../context/SensorContext";
import { averageFingers, captureFrames } from "../lib/captureFrames";
import {
  buildCalibrationCsv,
  buildFramesCsv,
  downloadCsvFile,
  listFingers,
  nextRep,
  zeroFingers,
  sampleRateHz,
  sampleWarnings,
  SIGN_TYPE_WINDOW_MS,
  type CollectData,
  type CollectSample,
  type CollectSession,
  type HandReading,
  type SignType,
} from "../lib/collectData";
import { handName, otherHand, type Hand } from "../lib/hands";
import { loadCollectData, saveCollectData } from "../lib/collectStorage";
import { deleteUploadedSample, isTeamMember, uploadPending } from "../lib/teamRecordings";
import { saveClip, SAVE_TO_DISK, TAIL_MS, useTakeCamera } from "../lib/takeVideo";

/** The camera preview: shows the wearer what the clip will see. */
function CameraPreview({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      muted
      playsInline
      className="aspect-video w-full max-w-sm -scale-x-100 rounded-[var(--radius-control)] bg-ink object-cover"
      aria-label="Camera preview"
    />
  );
}

gsap.registerPlugin(useGSAP);

const PARTICIPANT_KEY = "bridge-collect-participant-id";
const NOTES_MAX = 140;
const LABEL_MAX = 40;
const CALIB_HOLD_MS = 1500;
const MIN_WINDOW_MS = 200;
const MAX_WINDOW_MS = 30000;

const SIGN_TYPE_OPTIONS: { value: SignType; label: string }[] = [
  { value: "static", label: "Static" },
  { value: "moving", label: "Moving" },
  { value: "none", label: "None" },
];

type CalibStep = "idle" | "open" | "open_hold" | "closed" | "closed_hold" | "done";
type RecPhase = "idle" | "countdown" | "capturing";
type TeamStatus = "checking" | "member" | "not_member" | "offline";

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const fieldClass =
  "h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--control-border)] bg-surface px-3 text-[0.95rem] text-ink placeholder:text-ink-faint transition-colors duration-150 hover:border-ink-muted disabled:bg-wash disabled:text-ink-muted";

/** A big countdown digit that drops in on every tick. */
function Tick({ n, label }: { n: number; label: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useGSAP(
    () => {
      if (prefersReduced() || !ref.current) return;
      gsap.fromTo(ref.current, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.24, ease: "power2.out" });
    },
    { scope: ref, dependencies: [n] }
  );
  return (
    <p ref={ref} className="tabular font-display text-[4rem] font-extrabold leading-none text-ink" role="status" aria-label={`${label} ${n}`}>
      {n}
    </p>
  );
}

/** Fills once over the real hold time while the glove is being read. */
function HoldBar({ ms }: { ms: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const bar = ref.current?.firstElementChild;
      if (!bar) return;
      if (prefersReduced()) {
        gsap.set(bar, { scaleX: 1 });
        return;
      }
      gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: ms / 1000, ease: "none" });
    },
    { scope: ref }
  );
  return (
    <div ref={ref} className="mx-auto mt-4 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-hairline" aria-hidden>
      <div className="h-full origin-left scale-x-0 rounded-full bg-ink" />
    </div>
  );
}

function Notice({ tone, children }: { tone: "ok" | "info" | "danger" | "warn"; children: ReactNode }) {
  const styles = {
    ok: "bg-ok-wash text-ok",
    info: "bg-wash text-ink",
    danger: "bg-danger-wash text-danger",
    warn: "bg-warn-wash text-warn",
  }[tone];
  const Icon = { ok: Check, info: Info, danger: AlertTriangle, warn: AlertTriangle }[tone];
  return (
    <p
      role={tone === "danger" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-[var(--radius-control)] px-3.5 py-2.5 text-sm font-semibold ${styles}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** e.g. "right hand" or "both hands, right dominant". */
function sessionLabel(s: CollectSession): string {
  return s.other ? `both hands, ${handName(s.hand)} dominant` : `${handName(s.hand)} hand`;
}

/** `onDataChange` lets the Collect page hand the samples to Movement Lab. */
export default function DataCollector({ onDataChange }: { onDataChange?: (data: CollectData) => void }) {
  const {
    allConnected: connected,
    hands,
    gloves,
    setup,
    connectHand,
    disconnect,
    latest,
    subscribeHand,
    simulating,
    setSimulating,
    saveCalibrationFor,
  } = useSensor();
  const anyConnected = hands.some((h) => gloves[h].connected);
  const onDataChangeRef = useRef(onDataChange);
  onDataChangeRef.current = onDataChange;

  // ── Session setup ──
  const [participantId, setParticipantId] = useState(() => readStored(PARTICIPANT_KEY) ?? "");
  const [calibStep, setCalibStep] = useState<CalibStep>("idle");
  const [calibCountdown, setCalibCountdown] = useState(0);
  const [activeSession, setActiveSession] = useState<CollectSession | null>(null);
  const [sessionMsg, setSessionMsg] = useState("");

  // ── Record panel ──
  const [label, setLabel] = useState("");
  const [signType, setSignType] = useState<SignType>("static");
  const [windowMs, setWindowMs] = useState(SIGN_TYPE_WINDOW_MS.static);
  const [notes, setNotes] = useState("");
  const [recPhase, setRecPhase] = useState<RecPhase>("idle");
  const [recCountdown, setRecCountdown] = useState(0);
  const [recProgress, setRecProgress] = useState(0);
  const [takeWarning, setTakeWarning] = useState("");

  // ── Stored data ──
  const [data, setData] = useState<CollectData>({ sessions: [], samples: [] });
  const dataRef = useRef<CollectData>(data);
  const [loaded, setLoaded] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState("");
  const [saveError, setSaveError] = useState("");

  // ── Team dataset (Supabase) ──
  const [team, setTeam] = useState<TeamStatus>("checking");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");
  const syncingRef = useRef(false);

  useEffect(() => {
    isTeamMember()
      .then((member) => setTeam(member ? "member" : "not_member"))
      .catch(() => setTeam("offline"));
  }, []);

  useEffect(() => writeStored(PARTICIPANT_KEY, participantId), [participantId]);

  useEffect(() => {
    let cancelled = false;
    loadCollectData()
      .then((saved) => {
        if (cancelled || !saved) return;
        dataRef.current = saved;
        setData(saved);
        onDataChangeRef.current?.(saved);
        const n = saved.samples.length;
        if (n > 0) setRestoreMsg(`Restored ${n} sample${n === 1 ? "" : "s"} from a previous session.`);
      })
      .catch((err) => {
        if (!cancelled) setSaveError("Couldn't read saved data: " + errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Update data in memory and autosave it to IndexedDB. */
  async function commit(next: CollectData) {
    dataRef.current = next;
    setData(next);
    onDataChangeRef.current?.(next);
    try {
      await saveCollectData(next);
      setSaveError("");
    } catch (err) {
      setSaveError("Autosave failed. Download the CSV to keep your data. (" + errorMessage(err) + ")");
    }
  }

  /** Uploads anything not yet in the team dataset. Safe to call often. */
  async function sync() {
    if (team !== "member" || syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      const sent = await uploadPending(dataRef.current);
      if (sent.size) {
        await commit({
          ...dataRef.current,
          samples: dataRef.current.samples.map((s) => (sent.has(s.sample_id) ? { ...s, uploaded: true } : s)),
        });
      }
      setSyncError("");
    } catch (err) {
      setSyncError("Upload failed; samples are safe in this browser. (" + errorMessage(err) + ")");
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }

  // Catch up on anything recorded offline or before signing in to a team account.
  useEffect(() => {
    if (loaded && team === "member") sync();
  }, [loaded, team]);

  const normalizedLabel = label.trim().toUpperCase();
  const windowValid = windowMs >= MIN_WINDOW_MS && windowMs <= MAX_WINDOW_MS;

  async function countdown(seconds: number, setValue: (n: number) => void) {
    for (let i = seconds; i > 0; i--) {
      setValue(i);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setValue(0);
  }

  async function startSession() {
    const pid = participantId.trim();
    if (!pid) {
      setSessionMsg("Enter a participant ID first.");
      return;
    }
    setSessionMsg("");
    setActiveSession(null);

    // Every glove in use is read at once: both hands open, then both fists.
    const sessionHands = [...hands];
    const readAll = async () =>
      Promise.all(sessionHands.map(async (h) => (await captureFrames((cb) => subscribeHand(h, cb), CALIB_HOLD_MS)).frames));

    setCalibStep("open");
    await countdown(3, setCalibCountdown);
    setCalibStep("open_hold");
    const openFrames = await readAll();
    const open = sessionHands.map((h, i) => averageFingers(openFrames[i], latest(h).fingers));

    setCalibStep("closed");
    await countdown(3, setCalibCountdown);
    setCalibStep("closed_hold");
    const closedFrames = await readAll();
    const closed = sessionHands.map((h, i) => averageFingers(closedFrames[i], latest(h).fingers));

    // A sensor reading 0 means a loose connection, and calibrating with it would
    // skew every bend in the session, so don't start one.
    const problems = sessionHands.flatMap((h, i) => {
      const dead = zeroFingers([...openFrames[i], ...closedFrames[i]].map((f) => f.fingers));
      if (!dead.length) return [];
      return [`${sessionHands.length > 1 ? `${handName(h)} glove: ` : ""}${listFingers(dead)}`];
    });
    if (problems.length > 0) {
      setCalibStep("idle");
      setSessionMsg(
        `${problems.join("; ")} read 0 while calibrating. That's a loose sensor connection, not a bend. ` +
          "Check the wiring until the live reading stays above 0 when bent, then start the session again."
      );
      return;
    }

    // Shared app-wide, so Translate and the Lab use this calibration too.
    sessionHands.forEach((h, i) => saveCalibrationFor(h, { open: open[i], closed: closed[i] }));
    setCalibStep("done");

    const [main] = sessionHands;
    const session: CollectSession = {
      session_id: crypto.randomUUID(),
      participant_id: pid,
      hand: main,
      calibrated_at: new Date().toISOString(),
      open: open[0],
      closed: closed[0],
      ...(sessionHands.length > 1 && { other: { open: open[1], closed: closed[1] } }),
    };
    setActiveSession(session);
    setSessionMsg(`Session started (${pid}, ${sessionLabel(session)})`);
    await commit({ ...dataRef.current, sessions: [...dataRef.current.sessions, session] });
  }

  function selectSignType(t: SignType) {
    setSignType(t);
    setWindowMs(SIGN_TYPE_WINDOW_MS[t]);
  }

  const camera = useTakeCamera();
  const [videoNote, setVideoNote] = useState("");

  async function recordSample() {
    const session = activeSession;
    if (!session || sessionMismatch || !normalizedLabel || !windowValid || recPhase !== "idle") return;
    // Snapshot the settings so edits during the countdown don't change this sample.
    const sampleLabel = normalizedLabel;
    const sampleType = signType;
    const sampleWindow = windowMs;
    const sampleNotes = notes.trim();

    setTakeWarning("");
    setRecPhase("countdown");
    // The clip starts with the countdown, so it shows the hand getting into position.
    const clip = camera.stream ? await camera.startClip() : null;
    await countdown(3, setRecCountdown);
    setRecPhase("capturing");
    setRecProgress(0);
    const recordedAt = new Date().toISOString();
    // The two gloves stream separately; each dominant-hand frame takes the other
    // glove's latest reading, so both hands line up frame by frame.
    const second = session.other ? otherHand(session.hand) : null;
    const others = new Map<SensorFrame, { fingers: number[]; imu: number[] }>();
    const subscribeMain: SubscribeFn = (cb) =>
      subscribeHand(session.hand, (f) => {
        if (second) others.set(f, latest(second));
        cb(f);
      });
    const { start, frames } = await captureFrames(subscribeMain, sampleWindow, setRecProgress);
    const toPct = (raw: number[], c: { open: number[]; closed: number[] }) =>
      raw.map((r, j) => Math.round(rawToBendNormalized(r, c.open[j], c.closed[j]) * 1000) / 10);
    // float32 → shortest decimal that round-trips, instead of 0.10000000149…
    const toImu = (imu: number[]) => imu.map((v) => Number(v.toPrecision(7)));
    // No reading yet from the other glove: zeros, which sampleWarnings() flags.
    const otherReading = (
      o: { fingers: number[]; imu: number[] } | undefined,
      c: { open: number[]; closed: number[] }
    ): HandReading => {
      const fingers = o?.fingers ?? [0, 0, 0, 0, 0];
      return { raw: [...fingers], pct: toPct(fingers, c), imu: toImu(o?.imu ?? new Array(9).fill(0)) };
    };

    const sample: CollectSample = {
      sample_id: crypto.randomUUID(),
      session_id: session.session_id,
      participant_id: session.participant_id,
      hand: session.hand,
      label: sampleLabel,
      sign_type: sampleType,
      rep: nextRep(dataRef.current.samples, session.session_id, sampleLabel),
      window_ms: sampleWindow,
      recorded_at: recordedAt,
      notes: sampleNotes,
      frames: frames.map((f, i) => ({
        frame_idx: i,
        t_ms: Math.round(f.t - start),
        raw: [...f.fingers],
        pct: toPct(f.fingers, session),
        imu: toImu(f.imu),
        ...(session.other && { other: otherReading(others.get(f), session.other) }),
      })),
    };

    const deadMain = zeroFingers(sample.frames.map((f) => f.raw));
    const deadOther = zeroFingers(sample.frames.flatMap((f) => (f.other ? [f.other.raw] : [])));
    const both = !!session.other;
    const dead = [
      ...(deadMain.length ? [(both ? `${handName(session.hand)} glove: ` : "") + listFingers(deadMain)] : []),
      ...(deadOther.length ? [`${handName(otherHand(session.hand))} glove: ${listFingers(deadOther)}`] : []),
    ];
    if (dead.length > 0) {
      setTakeWarning(
        `${dead.join("; ")} read 0 during this take: a loose sensor connection, so the model can't use it. ` +
          `Delete it (${sampleLabel} rep ${sample.rep}) and record it again once the live reading stays above 0.`
      );
    }

    setRecPhase("idle");
    if (clip) {
      // Saved in the background so the next take can start; the glove frame at t=0 is this far into the clip.
      const offset = start - clip.startedAt;
      setVideoNote("Saving the video…");
      window.setTimeout(() => {
        clip
          .stop()
          .then((blob) => saveClip(sample.sample_id, blob, offset, sampleLabel))
          .then((where) => setVideoNote(`Video of ${sampleLabel} rep ${sample.rep} saved to ${where}.`))
          .catch((err) => setVideoNote(`The video didn't save: ${String(err?.message ?? err)}`));
      }, TAIL_MS);
    }
    await commit({ ...dataRef.current, samples: [...dataRef.current.samples, sample] });
    await sync();
  }

  async function deleteLastSample() {
    const samples = dataRef.current.samples;
    if (samples.length === 0) return;
    const last = samples[samples.length - 1];
    if (last.uploaded) {
      try {
        await deleteUploadedSample(last.sample_id);
      } catch (err) {
        setSyncError("Couldn't delete it from the team dataset. (" + errorMessage(err) + ")");
        return;
      }
    }
    await commit({ ...dataRef.current, samples: samples.slice(0, -1) });
  }

  async function clearSavedData() {
    const n = dataRef.current.samples.length;
    const ok = window.confirm(
      `Delete all ${n} sample${n === 1 ? "" : "s"} saved in this browser? ` +
        "This can't be undone, so download the CSV first if you need it. " +
        "Samples already uploaded stay in the team dataset."
    );
    if (!ok) return;
    setRestoreMsg("");
    // Keep the active session's calibration so new samples still export with it.
    await commit({ sessions: activeSession ? [activeSession] : [], samples: [] });
  }

  function downloadCsv() {
    const { sessions, samples } = dataRef.current;
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const usedSessions = new Set(samples.map((s) => s.session_id));
    downloadCsvFile(`asl-frames-${stamp}.csv`, buildFramesCsv(samples));
    downloadCsvFile(
      `asl-calibration-${stamp}.csv`,
      buildCalibrationCsv(sessions.filter((s) => usedSessions.has(s.session_id)))
    );
  }

  /** The active session's calibration for a hand, if that hand is in the session. */
  function sessionCalibration(h: Hand) {
    if (!activeSession) return null;
    if (h === activeSession.hand) return activeSession;
    return activeSession.other ?? null;
  }

  function bendPercents(h: Hand) {
    const c = sessionCalibration(h);
    return gloves[h].fingers.map((raw, i) =>
      Math.round((c ? rawToBendNormalized(raw, c.open[i], c.closed[i]) : rawToBendUncalibrated(raw)) * 100)
    );
  }

  // A session is tied to the hand setup it was calibrated with.
  const sessionMismatch =
    !!activeSession && (activeSession.hand !== setup.dominant || !!activeSession.other !== (setup.mode === "two"));

  const calibInProgress = calibStep !== "idle" && calibStep !== "done";
  const recording = recPhase !== "idle";
  const samples = data.samples;
  const lastSample = samples[samples.length - 1];
  const nextRepNum =
    activeSession && normalizedLabel
      ? nextRep(samples, activeSession.session_id, normalizedLabel)
      : 0;

  function imuGroups(h: Hand) {
    const { acc, gyr, mag } = gloves[h].imu;
    return [
      { name: "Accelerometer", values: acc.map((v) => v.toFixed(0)), unit: "mg" },
      { name: "Gyroscope", values: gyr.map((v) => v.toFixed(1)), unit: "dps" },
      { name: "Magnetometer", values: mag.map((v) => v.toFixed(1)), unit: "µT" },
    ];
  }
  const calibOpen = calibStep === "open" || calibStep === "open_hold";
  const uploadedCount = samples.filter((s) => s.uploaded).length;

  return (
    <div className="space-y-6">
      <div className={`grid gap-6 ${connected ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:items-start" : ""}`}>
        <div className="min-w-0 space-y-6">
          {/* ── Glove + participant + session start ── */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-5">
              <div className="min-w-0">
                {hands.map((h) => (
                  <p key={h} className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <StatusDot tone={gloves[h].connected ? "ok" : "off"} />
                    <span className="min-w-0">
                      {hands.length > 1 && <span className="capitalize">{handName(h)}: </span>}
                      {gloves[h].status}
                    </span>
                  </p>
                ))}
                {activeSession && (
                  <p className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
                    <StatusDot tone="ok" />
                    Session active: {activeSession.participant_id}, {sessionLabel(activeSession)}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {import.meta.env.DEV && (
                  <label className="flex min-h-11 items-center gap-2 text-sm text-ink-muted">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--ink)]"
                      checked={simulating}
                      disabled={(anyConnected && !simulating) || recording || calibInProgress}
                      onChange={(e) => setSimulating(e.target.checked)}
                    />
                    Simulate glove (dev)
                  </label>
                )}
                {hands
                  .filter((h) => !gloves[h].connected)
                  .map((h) => (
                    <Button key={h} onClick={() => connectHand(h)}>
                      <Bluetooth className="h-4 w-4" aria-hidden />
                      {hands.length > 1 ? `Connect ${handName(h)} glove` : "Connect via Bluetooth"}
                    </Button>
                  ))}
                {anyConnected && (
                  <Button variant="secondary" onClick={disconnect} disabled={recording || calibInProgress}>
                    Disconnect
                  </Button>
                )}
              </div>
            </div>

            <div className="pt-5">
              <h2 className="font-display text-heading text-ink">Session</h2>
              <p className="mt-1 max-w-prose text-sm text-ink-muted">
                Starting a session calibrates the glove{hands.length > 1 ? "s (both hands open, then both fists)" : " (open hand, then fist)"}{" "}
                and resets rep counts. The hand setup applies to every sample in the session.
              </p>

              <div className="mt-5">
                <HandSetupPicker disabled={calibInProgress || recording} />
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <label className="mb-1.5 block text-sm font-semibold text-ink" htmlFor="participant-id">
                    Participant ID
                  </label>
                  <input
                    id="participant-id"
                    type="text"
                    value={participantId}
                    onChange={(e) => setParticipantId(e.target.value)}
                    placeholder="e.g. P01"
                    className={fieldClass}
                    maxLength={40}
                  />
                </div>
                <Button
                  onClick={startSession}
                  disabled={!connected || !loaded || calibInProgress || recording || !participantId.trim()}
                  variant={activeSession ? "secondary" : "primary"}
                >
                  {activeSession ? (
                    <>
                      <RotateCcw className="h-4 w-4" aria-hidden />
                      Start new session
                    </>
                  ) : (
                    "Start session"
                  )}
                </Button>
              </div>

              {activeSession && sessionMismatch && (
                <p className="mt-3 text-sm font-semibold text-warn">
                  The current session is {sessionLabel(activeSession)}. Start a new session to record with this setup.
                </p>
              )}

              {(sessionMsg || restoreMsg || syncError || saveError) && (
                <div className="mt-5 space-y-2">
                  {sessionMsg && <Notice tone={sessionMsg.startsWith("Session started") ? "ok" : "warn"}>{sessionMsg}</Notice>}
                  {restoreMsg && <Notice tone="info">{restoreMsg}</Notice>}
                  {syncError && <Notice tone="danger">{syncError}</Notice>}
                  {saveError && <Notice tone="danger">{saveError}</Notice>}
                </div>
              )}

              {connected && calibInProgress && (
                <div className="mt-5 flex flex-col items-center gap-5 rounded-[var(--radius-card)] bg-wash px-5 py-6 text-center sm:flex-row sm:text-left">
                  <HandDiagram
                    bends={calibOpen ? [0, 0, 0, 0, 0] : [1, 1, 1, 1, 1]}
                    className="w-24 shrink-0"
                    label={calibOpen ? "An open hand" : "A closed fist"}
                  />
                  <div className="min-w-0 flex-1" aria-live="polite">
                    {calibStep === "open" && (
                      <>
                        <p className="font-display text-heading text-ink">Spread your hand open</p>
                        <p className="mt-1 text-sm text-ink-muted">Reading starts in</p>
                        <div className="mt-2"><Tick n={calibCountdown} label="Open hand in" /></div>
                      </>
                    )}
                    {calibStep === "open_hold" && (
                      <>
                        <p className="font-display text-heading text-ink">Hold still</p>
                        <p className="mt-1 text-sm text-ink-muted">Reading your open hand.</p>
                        <HoldBar key="open" ms={CALIB_HOLD_MS} />
                      </>
                    )}
                    {calibStep === "closed" && (
                      <>
                        <p className="font-display text-heading text-ink">Make a fist</p>
                        <p className="mt-1 text-sm text-ink-muted">Reading starts in</p>
                        <div className="mt-2"><Tick n={calibCountdown} label="Fist in" /></div>
                      </>
                    )}
                    {calibStep === "closed_hold" && (
                      <>
                        <p className="font-display text-heading text-ink">Hold still</p>
                        <p className="mt-1 text-sm text-ink-muted">Reading your fist.</p>
                        <HoldBar key="closed" ms={CALIB_HOLD_MS} />
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* ── Record ── */}
          {connected && activeSession && (
            <Card title="Record a sample" description="Sign during the window after the countdown. Every recording is saved in this browser right away.">
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1">
                    <label className="mb-1.5 block text-sm font-semibold text-ink" htmlFor="collect-label">
                      Label
                    </label>
                    <input
                      id="collect-label"
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="e.g. A, HELLO, NONE"
                      className={`${fieldClass} font-semibold uppercase placeholder:normal-case placeholder:font-normal`}
                      maxLength={LABEL_MAX}
                      disabled={recording}
                    />
                  </div>
                  <div>
                    <p className="mb-1.5 text-sm font-semibold text-ink" aria-hidden>
                      Sign type
                    </p>
                    <Segmented
                      label="Sign type"
                      options={SIGN_TYPE_OPTIONS}
                      value={signType}
                      onChange={selectSignType}
                      disabled={recording}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="sm:w-36">
                    <label className="mb-1.5 block text-sm font-semibold text-ink" htmlFor="collect-window">
                      Window (ms)
                    </label>
                    <input
                      id="collect-window"
                      type="number"
                      value={windowMs || ""}
                      onChange={(e) => setWindowMs(Number(e.target.value))}
                      min={MIN_WINDOW_MS}
                      max={MAX_WINDOW_MS}
                      step={100}
                      aria-invalid={!windowValid}
                      aria-describedby={!windowValid ? "collect-window-error" : undefined}
                      className={`${fieldClass} tabular ${windowValid ? "" : "border-danger hover:border-danger"}`}
                      disabled={recording}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <label className="mb-1.5 block text-sm font-semibold text-ink" htmlFor="collect-notes">
                      Notes <span className="font-normal text-ink-muted">(optional)</span>
                    </label>
                    <input
                      id="collect-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Anything odd about this take"
                      className={fieldClass}
                      maxLength={NOTES_MAX}
                    />
                  </div>
                </div>
                {!windowValid && (
                  <p id="collect-window-error" className="text-sm font-semibold text-danger">
                    The window must be between {MIN_WINDOW_MS} and {MAX_WINDOW_MS} ms.
                  </p>
                )}

                <div className="space-y-3 border-t border-hairline pt-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      variant={camera.stream ? "primary" : "secondary"}
                      size="sm"
                      onClick={camera.stream ? camera.stopCamera : camera.startCamera}
                      disabled={recording}
                      aria-pressed={!!camera.stream}
                    >
                      {camera.stream ? "Camera on" : "Record video too"}
                    </Button>
                    <p className="text-sm text-ink-muted">
                      {camera.stream
                        ? `Each take is filmed from the countdown, so Replay can show it next to the glove data. Saved ${
                            SAVE_TO_DISK ? "to data_collected/raw/video/" : "as a download"
                          }, never uploaded.`
                        : "Film each take, so you can check the glove data against what your hand did."}
                    </p>
                  </div>
                  {camera.error && <p className="text-sm font-semibold text-danger">{camera.error}</p>}
                  {camera.stream && <CameraPreview stream={camera.stream} />}
                  {videoNote && (
                    <p className="text-sm text-ink-muted" role="status">
                      {videoNote}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-3 border-t border-hairline pt-4 sm:flex-row sm:items-center">
                  <Button
                    size="lg"
                    onClick={recordSample}
                    disabled={recording || calibInProgress || sessionMismatch || !normalizedLabel || !windowValid}
                    className="sm:min-w-[11rem]"
                  >
                    {recPhase === "countdown"
                      ? `Starting in ${recCountdown}…`
                      : recPhase === "capturing"
                        ? "Recording…"
                        : "Record"}
                  </Button>
                  {normalizedLabel && (
                    <p className="text-sm text-ink-muted">
                      Next: <span className="font-display font-bold text-ink">{normalizedLabel}</span>, rep{" "}
                      <span className="tabular">{nextRepNum}</span>, {signType},{" "}
                      <span className="tabular">{windowMs} ms</span>
                    </p>
                  )}
                </div>

                {recPhase === "countdown" && (
                  <div className="rounded-[var(--radius-card)] bg-wash py-5 text-center">
                    <p className="text-sm text-ink-muted">Get ready to sign {normalizedLabel}</p>
                    <div className="mt-1"><Tick n={recCountdown} label="Recording starts in" /></div>
                  </div>
                )}
                {recPhase === "capturing" && (
                  <div className="rounded-[var(--radius-card)] bg-wash px-5 py-5">
                    <p className="mb-3 flex justify-between text-sm font-semibold text-ink" aria-live="polite">
                      <span>Recording. Sign now.</span>
                      <span className="tabular text-ink-muted">{Math.round(recProgress * 100)}%</span>
                    </p>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-hairline"
                      role="progressbar"
                      aria-label="Recording progress"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(recProgress * 100)}
                    >
                      <div
                        className="h-full origin-left rounded-full bg-ink transition-transform duration-100 ease-linear"
                        style={{ transform: `scaleX(${recProgress})` }}
                      />
                    </div>
                  </div>
                )}
                {takeWarning && recPhase === "idle" && <Notice tone="danger">{takeWarning}</Notice>}
              </div>
            </Card>
          )}
        </div>

        {/* ── Live readings ── */}
        {connected && (
          <Card
            title="Live readings"
            description={activeSession ? "Raw value and bend, using this session's calibration." : "Raw values. Start a session to see bends."}
            className="lg:sticky lg:top-20"
          >
            <div className="space-y-6">
              {hands.map((h) => {
                const pct = bendPercents(h);
                const calibrated = !!sessionCalibration(h);
                return (
                  <div key={h}>
                    {hands.length > 1 && (
                      <p className="mb-3 text-sm font-semibold capitalize text-ink">{handName(h)} hand</p>
                    )}
                    <div className="space-y-3.5">
                      {FINGERS.map((f, i) => (
                        <div key={f.key}>
                          <div className="mb-1 flex justify-between gap-2 text-sm">
                            <span className="flex items-center gap-2 font-semibold text-ink">
                              <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} aria-hidden />
                              {f.name}
                            </span>
                            {gloves[h].fingers[i] === 0 ? (
                              <span className="font-semibold text-danger">raw 0: sensor disconnected</span>
                            ) : (
                              <span className="tabular text-ink-muted">
                                raw {gloves[h].fingers[i]}
                                {calibrated && <span className="ml-2 font-semibold text-ink">{pct[i]}% bent</span>}
                              </span>
                            )}
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: fingerTint(f.color, 16) }} aria-hidden>
                            <div
                              className="h-full origin-left rounded-full transition-transform duration-100 ease-out"
                              style={{ background: f.color, transform: `scaleX(${Math.max(0, Math.min(100, pct[i])) / 100})` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <dl className="mt-5 space-y-1.5 border-t border-hairline pt-4 text-sm">
                      {imuGroups(h).map((g) => (
                        <div key={g.name} className="flex justify-between gap-3">
                          <dt className="text-ink-muted">{g.name}</dt>
                          <dd className="tabular text-right text-ink">
                            {g.values.join(" / ")} <span className="text-ink-muted">{g.unit}</span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>

      {/* ── Sample log ── */}
      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h2 className="font-display text-heading text-ink">
              Samples <span className="tabular text-ink-muted">({samples.length})</span>
            </h2>
            <TeamSyncStatus
              team={team}
              uploaded={uploadedCount}
              total={samples.length}
              syncing={syncing}
              onSync={sync}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={downloadCsv} disabled={samples.length === 0} className="max-md:h-11">
              <Download className="h-4 w-4" aria-hidden />
              Download CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={deleteLastSample} disabled={!lastSample || recording} className="max-md:h-11">
              <Undo2 className="h-4 w-4" aria-hidden />
              Delete last sample
              {lastSample && ` (${lastSample.label} rep ${lastSample.rep})`}
            </Button>
            <Button variant="danger" size="sm" onClick={clearSavedData} disabled={samples.length === 0 || recording} className="max-md:h-11">
              <Trash2 className="h-4 w-4" aria-hidden />
              Clear saved data
            </Button>
          </div>
        </div>

        {samples.length > 0 ? (
          <ul className="mt-5 max-h-80 divide-y divide-hairline overflow-y-auto rounded-[var(--radius-control)] border border-hairline text-sm">
            {[...samples].reverse().map((s) => (
              <li key={s.sample_id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                <span className="w-16 min-w-0 truncate font-display text-base font-bold text-ink" title={s.label}>
                  {s.label}
                </span>
                <span className="tabular w-12 text-ink">rep {s.rep}</span>
                <span className="w-16 text-ink-muted">{s.sign_type}</span>
                <span className="tabular text-ink-muted">
                  {s.frames.length} frames, {Math.round(sampleRateHz(s))} Hz
                </span>
                <span className="tabular text-ink-muted">{new Date(s.recorded_at).toLocaleTimeString()}</span>
                <span className="flex flex-wrap gap-1 sm:ml-auto">
                  {sampleWarnings(s).map((w) => (
                    <span key={w} className="rounded-md bg-warn-wash px-2 py-0.5 text-xs font-semibold text-warn">
                      {w}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-[var(--radius-control)] bg-wash px-4 py-6 text-center text-sm text-ink-muted">
            {loaded ? "No samples yet. Start a session and record one." : "Loading saved samples…"}
          </p>
        )}
      </Card>
    </div>
  );
}

function TeamSyncStatus({ team, uploaded, total, syncing, onSync }: {
  team: TeamStatus;
  uploaded: number;
  total: number;
  syncing: boolean;
  onSync: () => void;
}) {
  if (team === "checking") return null;
  if (team === "offline") {
    return <p className="mt-1 text-sm font-semibold text-warn">Can't reach the team dataset; samples stay in this browser.</p>;
  }
  if (team === "not_member") {
    return (
      <p className="mt-1 text-sm text-ink-muted">
        This account isn't on the team, so samples stay in this browser. Ask a teammate to add you.
      </p>
    );
  }
  const pending = total - uploaded;
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-ink-muted" aria-live="polite">
      <span className="tabular">{syncing ? "Uploading…" : `${uploaded} of ${total} in the team dataset`}</span>
      {!syncing && pending > 0 && (
        <button
          type="button"
          onClick={onSync}
          className="min-h-11 font-semibold text-ink underline decoration-hairline decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-ink md:min-h-0"
        >
          Upload {pending} now
        </button>
      )}
    </p>
  );
}

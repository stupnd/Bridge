import { useRef, useState } from "react";
import { AlertTriangle, Delete, Pause, Play, Space, X } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useSensor } from "../context/SensorContext";
import { Button, Card, GloveGate, Page, PageHeader, Segmented } from "../components/common";
import LiveHandPanel from "../components/LiveHandPanel";
import FingerBars from "../components/FingerBars";
import { modelInfo, REST, STABLE_RUNS, useGloveModel, type SignSet } from "../lib/gloveModel";
import TeachSigns from "../components/TeachSigns";
import { appendSign } from "../lib/signText";
import { useSpeech } from "../lib/speech";
import SpeakToggle from "../components/SpeakToggle";
import {
  loadTakes,
  PERSONAL_MIN_VOTE,
  PERSONAL_STABLE_RUNS,
  REST as PERSONAL_REST,
  saveTakes,
  usePersonalModel,
  usePersonalThreshold,
  type Take,
} from "../lib/personalSigns";

type Engine = "personal" | "team";
const ENGINE_OPTIONS: { value: Engine; label: string }[] = [
  { value: "personal", label: "Your signs" },
  { value: "team", label: "Team model" },
];
const SIGN_SET_OPTIONS: { value: SignSet; label: string }[] = [
  { value: "letters", label: "Letters" },
  { value: "words", label: "Words" },
];
const SIGN_SET_KEY = "bridge-translate-sign-set";

/** Offered for teaching: Rest first, then the team models' letters and words. */
const TEACH_SIGNS = [
  PERSONAL_REST,
  ...[...modelInfo("letters").labels, ...modelInfo("words").labels].filter((l) => l !== REST && !modelInfo("words").dropped.includes(l)),
];

gsap.registerPlugin(useGSAP);

const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * J and Z are traced starting from another hand shape (I for J, a pointing index for Z),
 * which is often typed first while the hand holds it. A J or Z this soon after a typed
 * letter replaces that letter instead of adding to it.
 */
const TRACED_LETTERS = ["J", "Z"];
const TRACE_REPLACES_WITHIN_MS = 2000;

const pct = (p: number) => `${Math.round(p * 100)}%`;

export default function Translate() {
  const { connected, calibration, bends, imuLive } = useSensor();
  const [paused, setPaused] = useState(false);
  const [teaching, setTeaching] = useState(false);
  const [text, setText] = useState("");
  const [lastTyped, setLastTyped] = useState<string | null>(null);

  // Signs taught by the wearer, saved in this browser.
  const [takes, setTakesState] = useState<Take[]>(loadTakes);
  const [saveError, setSaveError] = useState<string | null>(null);
  function setTakes(next: Take[]) {
    setTakesState(next);
    setSaveError(saveTakes(next));
  }

  const ready = connected && !!calibration;
  const lastLetterAt = useRef(-Infinity);
  const speech = useSpeech();
  const onSign = (label: string) => {
    speech.speak(label);
    const now = performance.now();
    const replace = TRACED_LETTERS.includes(label) && now - lastLetterAt.current < TRACE_REPLACES_WITHIN_MS;
    setText((t) => appendSign(replace && /[A-Z]$/.test(t) ? t.slice(0, -1) : t, label));
    // A traced letter never replaces the one before it.
    lastLetterAt.current = label.length === 1 && !TRACED_LETTERS.includes(label) ? now : -Infinity;
    setLastTyped(label);
  };
  const [engineChoice, setEngineChoice] = useState<Engine | null>(null);
  // Letters or words: each has its own team model, since a smaller vocabulary is confused less.
  const [signSet, setSignSetState] = useState<SignSet>(() =>
    localStorage.getItem(SIGN_SET_KEY) === "words" ? "words" : "letters"
  );
  function setSignSet(next: SignSet) {
    setSignSetState(next);
    localStorage.setItem(SIGN_SET_KEY, next);
  }
  const teamInfo = modelInfo(signSet);
  const personalReady = takes.some((t) => t.label !== PERSONAL_REST);
  // Your own signs once any are taught; the team model until then.
  const engine: Engine = engineChoice ?? (personalReady ? "personal" : "team");
  const listening = ready && !paused && !teaching;
  const [threshold, setThreshold] = usePersonalThreshold();
  const personal = usePersonalModel(listening && engine === "personal", takes, onSign, threshold);
  const team = useGloveModel(listening && engine === "team", signSet, onSign);
  const model = engine === "personal" ? personal : team;
  const minVote = engine === "personal" ? PERSONAL_MIN_VOTE : teamInfo.minProbability;
  const stableRuns = engine === "personal" ? PERSONAL_STABLE_RUNS : STABLE_RUNS;

  const run = model.status === "running" ? model.run : null;
  const guess = run?.top[0];
  // Rest buffer after a typed word (words only): keep showing the word, fill the bar as it runs out.
  const resting = run?.phase === "rest";
  // What the big reading shows: the model's confident answer, if it isn't "rest".
  const current = resting ? lastTyped : run?.accepted && run.accepted !== REST ? run.accepted : null;
  const typedNow = resting || (!!current && current === lastTyped && run?.agreeing === stableRuns);
  // Why the best guess isn't being typed: under its confidence bar (some signs have a stricter
  // one), or, for your own signs, confident but not close enough to any take you recorded.
  const guessBar = guess && engine === "team" ? teamInfo.labelMinProbability[guess.label] ?? minVote : minVote;
  // Your signs: enough votes, but about as close to another taught sign (under the confidence threshold).
  const confidence = engine === "personal" ? personal.confidence : null;
  const unsure =
    !!guess && !run?.accepted && guess.label !== PERSONAL_REST && guess.prob >= guessBar && confidence !== null && confidence < threshold;
  const notCloseEnough = !!guess && !run?.accepted && guess.prob >= guessBar && !unsure;
  const progress = resting
    ? 1 - run!.restLeft / Math.max(1, teamInfo.restMs)
    : current ? run!.agreeing / stableRuns : 0;

  const readingKey = paused ? "paused" : current ?? run?.accepted ?? model.status;
  const letterScope = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap.fromTo(
        ".js-reading",
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.22, ease: "power2.out", overwrite: true },
      );
    },
    { scope: letterScope, dependencies: [readingKey] },
  );

  const statusLine = teaching
    ? "Recording a take. Nothing is typed until it's done."
    : paused
    ? "Paused. Your hand is still shown, but nothing is typed."
    : engine === "personal" && !personalReady
      ? "Teach at least one sign below to use your own signs."
    : model.status === "loading"
      ? "Loading the sign model…"
      : model.status === "error"
        ? `The sign model didn't load: ${model.message}`
        : resting
          ? "Typed. Rest your hand for a moment before the next word."
        : run?.phase === "ready"
          ? "Ready: sign the next word."
        : model.status === "warming"
          ? `Getting ready: the model needs ${engine === "personal" ? 1.5 : teamInfo.windowMs / 1000} seconds of glove data.`
          : current
            ? typedNow
              ? "Typed. Rest your hand or make another sign to type it again."
              : `Keep going: it's typed once the model agrees ${stableRuns} times in a row.`
            : run?.accepted === REST
              ? "Your hand is at rest. Make a sign."
              : unsure
                ? "Too close to another sign to be sure. Hold it steady, or lower the threshold if right signs are missed."
              : notCloseEnough
                ? "Hold the sign the way you recorded it, or record another take of it below."
              : engine === "personal"
                ? "No clear sign yet. If a sign you taught isn't picked up, record another take of it."
                : "No clear sign yet. Hold the sign steady.";

  return (
    <Page width="max-w-6xl">
      <PageHeader
        title="Translate"
        description={
          engine === "personal"
            ? "Sign with the glove. Recognizes the signs you taught below, from your own takes."
            : signSet === "letters"
              ? "Fingerspell with the glove: hold each letter until it's typed. J and Z are traced."
              : "Sign words with the glove. Each word is recognized from the last 2.5 seconds."
        }
        action={
          ready && (
            <div className="flex flex-wrap items-center gap-2">
              {engine === "team" && (
                <Segmented label="Sign type" options={SIGN_SET_OPTIONS} value={signSet} onChange={setSignSet} />
              )}
              <Segmented label="Recognizer" options={ENGINE_OPTIONS} value={engine} onChange={setEngineChoice} />
              <SpeakToggle enabled={speech.enabled} onChange={speech.setEnabled} supported={speech.supported} />
              <Button variant={paused ? "primary" : "secondary"} onClick={() => setPaused((p) => !p)}>
                {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
                {paused ? "Resume" : "Pause"}
              </Button>
            </div>
          )
        }
      />

      {ready && !imuLive && (
        <p
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-[var(--radius-control)] bg-warn-wash px-3.5 py-2.5 text-sm font-semibold text-warn"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          The motion sensor isn't sending data. Recognition uses hand tilt and motion, so results will be wrong until it's back.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-6">
        {/* The reading: the one thing to glance at while signing */}
        <Card className="order-1">
          <GloveGate what="start translating">
            <div ref={letterScope} className="flex flex-col items-center justify-center py-2 text-center lg:min-h-[22rem]">
              <div aria-live="polite" aria-atomic="true" className="flex w-full flex-col items-center">
                <p className="text-sm font-semibold text-ink-muted">{paused ? "Paused" : "Reading"}</p>

                <div className="mt-2 flex h-[9rem] w-full items-center justify-center sm:h-[11.5rem]">
                  {current && !paused ? (
                    <span
                      className={`js-reading break-words font-display font-extrabold leading-none text-ink ${
                        current.length === 1 ? "text-[8.5rem] sm:text-[11rem]" : "text-[2.75rem] sm:text-[4rem]"
                      }`}
                    >
                      {current}
                    </span>
                  ) : (
                    <span className="js-reading block h-1.5 w-14 rounded-full bg-hairline" aria-hidden />
                  )}
                </div>

                {/* Fixed height so the card doesn't jump as this line comes and goes. */}
                <p className="mt-4 min-h-[1.5rem] text-sm tabular text-ink-muted">
                  {!paused && guess && run && (
                    <>
                      {current
                        ? confidence !== null
                          ? `${pct(confidence)} confident`
                          : `${pct(guess.prob)} of votes`
                        : guess.label === REST || guess.label === PERSONAL_REST
                          ? "Hand at rest"
                          : unsure
                          ? `Maybe ${guess.label} (${Math.floor(confidence! * 100)}% confident, needs ${pct(threshold)})`
                          : notCloseEnough
                          ? `Closest is ${guess.label}, but not close enough to your takes`
                          : `Maybe ${guess.label} (${Math.floor(guess.prob * 100)}%, needs ${pct(guessBar)} to count)`}
                      {current && run.top[1] && `, next ${run.top[1].label} ${pct(run.top[1].prob)}`}
                    </>
                  )}
                </p>
              </div>

              {/* Agreement progress: 3 runs in a row (about 0.75 s) types the sign */}
              <div className="mt-5 w-full max-w-xs">
                <div className="h-2 w-full overflow-hidden rounded-full bg-wash" aria-hidden>
                  <div
                    className="h-full origin-left rounded-full bg-ink transition-transform duration-200"
                    style={{ transform: `scaleX(${paused ? 0 : progress})`, opacity: typedNow ? 0.25 : 1 }}
                  />
                </div>
                <p className="mt-2.5 min-h-[2.5rem] text-sm text-ink-muted">{statusLine}</p>
              </div>

              {/* Your signs only: how sure it must be before a sign is typed */}
              {engine === "personal" && personalReady && (
                <label className="mt-4 block w-full max-w-xs text-left">
                  <span className="flex items-baseline justify-between text-sm font-semibold text-ink">
                    Confidence threshold
                    <span className="tabular text-ink-muted">{pct(threshold)}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={0.9}
                    step={0.05}
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="mt-1.5 w-full accent-current text-ink"
                    aria-describedby="threshold-help"
                  />
                  <span id="threshold-help" className="mt-1 block text-xs text-ink-muted">
                    Raise it if extra words get typed; lower it if the right sign is missed.
                  </span>
                </label>
              )}
            </div>
          </GloveGate>
        </Card>

        {/* What the model sees: the live hand and its five bends */}
        {ready && (
          <Card
            className="order-3 lg:order-2 lg:flex lg:flex-col"
            title="Your hand"
            description="Live from the glove. Recognition uses these bends plus the hand's tilt and motion."
          >
            <div className="grid gap-5 lg:flex-1">
              <LiveHandPanel compact className="h-80" />
              <FingerBars bends={bends} compact />
            </div>
          </Card>
        )}

        {/* The typed text */}
        <Card className="order-2 lg:order-3 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-heading text-ink">Text</h2>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setText((t) => t + " ")} aria-label="Add space">
                <Space className="h-4 w-4" aria-hidden /> Space
              </Button>
              <Button variant="secondary" onClick={() => setText((t) => t.slice(0, -1))} disabled={!text} aria-label="Delete last character">
                <Delete className="h-4 w-4" aria-hidden /> Delete
              </Button>
              <Button variant="ghost" onClick={() => setText("")} disabled={!text}>
                <X className="h-4 w-4" aria-hidden /> Clear
              </Button>
            </div>
          </div>
          <div className="mt-4 min-h-[7.5rem] rounded-[var(--radius-control)] bg-wash px-4 py-4 sm:px-5">
            <p
              className={`whitespace-pre-wrap break-words font-display text-[2rem] font-semibold leading-tight tracking-wide sm:text-[2.5rem] ${
                text ? "text-ink" : "text-ink-faint"
              }`}
            >
              {text || "Signs you make appear here"}
            </p>
          </div>
        </Card>
      </div>

      {ready && (
        <div className="mt-6">
          {saveError && (
            <p className="mb-3 rounded-[var(--radius-control)] bg-danger-wash px-3.5 py-2.5 text-sm font-semibold text-danger" role="alert">
              Couldn't save your signs in this browser ({saveError}). They'll work until you reload.
            </p>
          )}
          <TeachSigns signs={TEACH_SIGNS} takes={takes} onChange={setTakes} onBusy={setTeaching} disabled={!ready} />
        </div>
      )}

      <p className="mt-6 max-w-3xl text-sm text-ink-muted">
        {engine === "personal" ? (
          <>
            Your signs are saved in this browser, and use the glove's current calibration. The team
            model only reliably recognizes the people and glove fittings it was trained on.
          </>
        ) : (
          <>
            The {signSet} model recognizes{" "}
            <span className="font-semibold text-ink">{teamInfo.labels.filter((l) => l !== REST && !teamInfo.dropped.includes(l)).join(" · ")}</span>. Trained
            on recordings from the left glove; it uses the calibration you did on the Glove page. Expect it to be unreliable on a
            new glove fitting: teach your own signs below for that.
          </>
        )}
      </p>
    </Page>
  );
}

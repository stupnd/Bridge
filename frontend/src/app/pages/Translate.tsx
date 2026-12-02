import { useRef, useState } from "react";
import { AlertTriangle, Delete, Pause, Play, Space, X } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useSensor } from "../context/SensorContext";
import { Button, Card, GloveGate, Page, PageHeader } from "../components/common";
import HandDiagram from "../components/HandDiagram";
import FingerBars from "../components/FingerBars";
import { MIN_PROBABILITY, MODEL_LABELS, REST, STABLE_RUNS, useGloveModel } from "../lib/gloveModel";

gsap.registerPlugin(useGSAP);

const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Letters run together ("HI"); words and phrases get spaces around them. */
function appendSign(text: string, label: string) {
  if (label.length === 1) return text + label;
  const sep = text && !text.endsWith(" ") ? " " : "";
  return `${text}${sep}${label} `;
}

const pct = (p: number) => `${Math.round(p * 100)}%`;

export default function Translate() {
  const { connected, calibration, bends, imuLive } = useSensor();
  const [paused, setPaused] = useState(false);
  const [text, setText] = useState("");
  const [lastTyped, setLastTyped] = useState<string | null>(null);

  const ready = connected && !!calibration;
  const model = useGloveModel(ready && !paused, (label) => {
    setText((t) => appendSign(t, label));
    setLastTyped(label);
  });

  const run = model.status === "running" ? model.run : null;
  const guess = run?.top[0];
  // What the big reading shows: the model's confident answer, if it isn't "rest".
  const current = run?.accepted && run.accepted !== REST ? run.accepted : null;
  const typedNow = !!current && current === lastTyped && run?.agreeing === STABLE_RUNS;
  const progress = current ? run!.agreeing / STABLE_RUNS : 0;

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

  const statusLine = paused
    ? "Paused. Your hand is still shown, but nothing is typed."
    : model.status === "loading"
      ? "Loading the sign model…"
      : model.status === "error"
        ? `The sign model didn't load: ${model.message}`
        : model.status === "warming"
          ? "Getting ready: the model needs about 2 seconds of glove data."
          : current
            ? typedNow
              ? "Typed. Rest your hand or make another sign to type it again."
              : "Keep going: it's typed once the model agrees 3 times in a row."
            : run?.accepted === REST
              ? "Your hand is at rest. Make a sign."
              : "No clear sign yet.";

  return (
    <Page width="max-w-6xl">
      <PageHeader
        title="Translate"
        description="Sign with the glove. Letters, words and moving signs (J, Z, YES…) are recognized from the last 2.5 seconds."
        action={
          ready && (
            <Button variant={paused ? "primary" : "secondary"} onClick={() => setPaused((p) => !p)}>
              {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
              {paused ? "Resume" : "Pause"}
            </Button>
          )
        }
      />

      {ready && !imuLive && (
        <p
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-[var(--radius-control)] bg-warn-wash px-3.5 py-2.5 text-sm font-semibold text-warn"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          The motion sensor isn't sending data. The model uses hand tilt and motion, so results will be wrong until it's back.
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
                      {current ? `${pct(guess.prob)} of votes` : `Best guess ${guess.label} (${Math.floor(guess.prob * 100)}%, needs ${pct(MIN_PROBABILITY)})`}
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
            </div>
          </GloveGate>
        </Card>

        {/* What the model sees: the live hand and its five bends */}
        {ready && (
          <Card
            className="order-3 lg:order-2 lg:flex lg:flex-col"
            title="Your hand"
            description="Live from the glove. The model uses these bends plus the hand's tilt and motion."
          >
            <div className="grid items-center gap-6 lg:flex-1 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[auto_minmax(0,1fr)]">
              <HandDiagram bends={bends} className="mx-auto w-32 sm:w-36" label="Live view of your hand from the glove" />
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

      <p className="mt-6 max-w-3xl text-sm text-ink-muted">
        Recognizes{" "}
        <span className="font-semibold text-ink">{MODEL_LABELS.filter((l) => l !== REST).join(" · ")}</span>. Trained on
        recordings from the left glove; it uses the calibration you did on the Glove page.
      </p>
    </Page>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Delete, Pause, Play, Space, X } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useSensor } from "../context/SensorContext";
import { Button, Card, GloveGate, Page, PageHeader } from "../components/common";
import FingerBars from "../components/FingerBars";
import { modelLetters, useSignModel, useSmoothedClassification } from "../lib/signModel";
import { useMotionLetters } from "../lib/useMotionLetters";
import SimulateSpelling from "../components/SimulateSpelling";
import MotionPanel from "../components/MotionPanel";
import MovingHand from "../components/MovingHand";

gsap.registerPlugin(useGSAP);

/** How long a letter must be held before it's added to the text. */
const HOLD_MS = 700;
/**
 * J and Z start from a held handshape (I for J), which may already have been
 * typed. A J or Z this soon after a typed letter replaces it instead of adding.
 */
const MOTION_REPLACES_WITHIN_MS = 2000;
const MOTION_LETTERS = ["J", "Z"];

const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Translate() {
  const { connected, calibration, bends, imuLive } = useSensor();
  const model = useSignModel();
  const [paused, setPaused] = useState(false);
  const [text, setText] = useState("");
  const [holdProgress, setHoldProgress] = useState(0);

  const active = connected && !!calibration && !paused;
  const result = useSmoothedClassification(model, bends, active);
  const current = result.label;
  const runnerUp = result.ranked.find((r) => r.label !== current);
  // Two letters too close to call: show both instead of typing a guess.
  const unsureOf = result.status === "unsure" ? result.ranked.slice(0, 2).map((r) => r.label) : null;

  // A letter is committed once it's held for HOLD_MS. To type it twice, change
  // to another shape (or relax your hand) in between.
  const lastCommitted = useRef<string | null>(null);
  // When the last handshape letter was typed (J/Z don't count), to know if a J/Z replaces it.
  const lastStaticTypedAt = useRef(-Infinity);
  // The handshape showing when a J/Z was traced: not typed until the hand changes shape.
  const afterMotion = useRef<string | null>(null);
  const [motionShown, setMotionShown] = useState<string | null>(null);

  const motion = useMotionLetters(active, (letter) => {
    const now = performance.now();
    const replace = now - lastStaticTypedAt.current < MOTION_REPLACES_WITHIN_MS;
    setText((t) => (replace && t.length ? t.slice(0, -1) : t) + letter);
    lastStaticTypedAt.current = -Infinity;
    lastCommitted.current = null;
    afterMotion.current = current;
    setMotionShown(letter);
  });
  const moving = motion.moving;

  useEffect(() => {
    if (!motionShown) return;
    const timer = setTimeout(() => setMotionShown(null), 900);
    return () => clearTimeout(timer);
  }, [motionShown]);

  useEffect(() => {
    if (current !== lastCommitted.current) lastCommitted.current = null;
    if (afterMotion.current !== null && current !== afterMotion.current) afterMotion.current = null;
    setHoldProgress(0);
    // Static letters need a still hand; a moving one may be tracing J or Z.
    if (!current || moving || current === lastCommitted.current || current === afterMotion.current) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, (now - start) / HOLD_MS);
      setHoldProgress(p);
      if (p < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setText((t) => t + current);
        lastCommitted.current = current;
        lastStaticTypedAt.current = performance.now();
        setHoldProgress(0);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [current, moving]);

  // Display only: the held letter has just been typed and is waiting for a new shape.
  const justTyped = !!current && lastCommitted.current === current;
  const ready = connected && !!calibration;

  // A short ease-out entry whenever the shown reading changes (letter, unsure pair, or none).
  const readingKey = paused ? "paused" : motionShown ? `motion-${motionShown}` : current ?? (unsureOf ? `unsure-${unsureOf.join("")}` : result.status);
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
    : motionShown
      ? `Typed ${motionShown} from the motion.`
    : moving
      ? "Moving. Hold still to type a letter, or finish tracing J or Z."
    : current
      ? justTyped
        ? "Typed. Change shape, or relax your hand, to type it again."
        : "Hold steady to type it."
      : unsureOf
        ? `Not sure: ${unsureOf.join(" or ")}? Hold the shape more clearly.`
        : result.status === "rest"
          ? "Your hand is relaxed. Make a letter shape."
          : "No letter matches this shape yet.";

  return (
    <Page width="max-w-6xl">
      <PageHeader
        title="Translate"
        description="Fingerspell with the glove. Hold each letter steady to type it."
        action={
          ready && (
            <Button variant={paused ? "primary" : "secondary"} onClick={() => setPaused((p) => !p)}>
              {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
              {paused ? "Resume" : "Pause"}
            </Button>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-6">
        {/* The reading: the one thing to glance at while signing */}
        <Card className="order-1">
          <GloveGate what="start translating">
            <div ref={letterScope} className="flex flex-col items-center justify-center py-2 text-center lg:min-h-[22rem]">
              <div aria-live="polite" aria-atomic="true" className="flex w-full flex-col items-center">
                <p className="text-sm font-semibold text-ink-muted">
                  {paused ? "Paused" : unsureOf ? "Two letters are close" : "Reading"}
                </p>

                <div className="mt-2 flex h-[9rem] items-center justify-center sm:h-[11.5rem]">
                  {motionShown && !paused ? (
                    <span className="js-reading font-display text-[8.5rem] font-extrabold leading-none text-ink sm:text-[11rem]">
                      {motionShown}
                    </span>
                  ) : unsureOf && !paused ? (
                    <div className="js-reading flex items-center gap-4 rounded-[var(--radius-card)] border-2 border-dashed border-warn/45 bg-warn-wash px-6 py-3 sm:gap-6 sm:px-8">
                      <span className="font-display text-[5rem] font-extrabold leading-none text-ink sm:text-[6.5rem]">
                        {unsureOf[0]}
                      </span>
                      <span className="font-display text-heading font-bold text-warn">or</span>
                      <span className="font-display text-[5rem] font-extrabold leading-none text-ink sm:text-[6.5rem]">
                        {unsureOf[1]}
                      </span>
                    </div>
                  ) : current ? (
                    <span className="js-reading font-display text-[8.5rem] font-extrabold leading-none text-ink sm:text-[11rem]">
                      {current}
                    </span>
                  ) : (
                    <span className="js-reading block h-1.5 w-14 rounded-full bg-hairline" aria-hidden />
                  )}
                </div>

                {/* Fixed height so the card doesn't jump as this line comes and goes. */}
                <p className={`mt-4 min-h-[1.5rem] text-sm tabular ${unsureOf && !paused ? "font-semibold text-warn" : "text-ink-muted"}`}>
                  {current && runnerUp && `${Math.round(result.confidence * 100)}% sure, next closest ${runnerUp.label}`}
                  {unsureOf && "Not typing until one letter wins."}
                </p>
              </div>

              {/* Hold-to-type progress */}
              <div className="mt-5 w-full max-w-xs">
                <div className="h-2 w-full overflow-hidden rounded-full bg-wash" aria-hidden>
                  <div
                    className="h-full origin-left rounded-full bg-ink"
                    style={{ transform: `scaleX(${current ? (justTyped ? 1 : holdProgress) : 0})`, opacity: justTyped ? 0.25 : 1 }}
                  />
                </div>
                <p className="mt-2.5 min-h-[2.5rem] text-sm text-ink-muted">{statusLine}</p>
                {!imuLive && (
                  <p className="text-sm font-semibold text-warn">
                    Motion sensor off. Letters still work from the finger sensors; J and Z need it.
                  </p>
                )}
              </div>
            </div>
          </GloveGate>
        </Card>

        {/* Why it read that: the live hand and its five bends */}
        {ready && (
          <Card
            className="order-3 lg:order-2 lg:flex lg:flex-col"
            title="Your hand"
            description="Live from the glove: it bends, turns and tilts with your hand. The letter comes from the five bends."
          >
            <div className="grid items-center gap-6 lg:flex-1 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[auto_minmax(0,1fr)]">
              <MovingHand bends={bends} />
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
              <Button variant="secondary" onClick={() => setText((t) => t.slice(0, -1))} disabled={!text} aria-label="Delete last letter">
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
              {text || "Letters you sign appear here"}
            </p>
          </div>
        </Card>

        {ready && <MotionPanel motion={motion} />}
      </div>

      <p className="mt-6 max-w-3xl text-sm text-ink-muted">
        Recognizes{" "}
        <span className="font-semibold text-ink">{[...new Set([...modelLetters(model), ...MOTION_LETTERS])].sort().join(" ")}</span>, learned from recorded samples.
        J and Z are read from the hand's motion, so trace them at a steady pace.
        Letters with similar finger bends (like E, S and T) are easy to mix up.{" "}
        <Link to="/app/lab" className="inline-flex items-center gap-1 font-semibold text-ink underline decoration-hairline underline-offset-4 hover:decoration-ink">
          Test the model in the Lab <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </p>

      {import.meta.env.DEV && <SimulateSpelling />}
    </Page>
  );
}

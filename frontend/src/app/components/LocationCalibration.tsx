/**
 * Location calibration: hold the hand at five spots (in front, mouth, forehead, chest, side)
 * so the 3D hand knows which spot the hand is at from how it's turned (lib/handLocation.ts).
 * Saved per glove in this browser.
 */
import { useState, type RefObject } from "react";
import type { Quaternion } from "three";
import { Button } from "./common";
import type { LiveHandHandle } from "./hand3d/LiveHand";
import { LOCATION_STEPS, meanRotation, saveAnchors, type LocationAnchor } from "../lib/handLocation";

const COUNTDOWN_S = 3;
const HOLD_MS = 1200;
const SAMPLE_MS = 40;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function LocationCalibration({ hand, handRef, onDone, onCancel }: {
  hand: "L" | "R";
  handRef: RefObject<LiveHandHandle | null>;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [step, setStep] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [holding, setHolding] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setError("");
    const anchors: LocationAnchor[] = [];
    for (let i = 0; i < LOCATION_STEPS.length; i++) {
      setStep(i);
      setHolding(false);
      for (let c = COUNTDOWN_S; c > 0; c--) {
        setCount(c);
        await wait(1000);
      }
      setHolding(true);
      // The first spot is "in front, palm to the screen": it also sets which way the screen is.
      if (i === 0) {
        handRef.current?.resetPosition();
        await wait(150);
      }
      const qs: Quaternion[] = [];
      for (let t = 0; t < HOLD_MS; t += SAMPLE_MS) {
        const q = handRef.current?.currentRotation();
        if (q) qs.push(q);
        await wait(SAMPLE_MS);
      }
      if (qs.length < 5) {
        setStep(null);
        setError("The 3D hand isn't getting motion data. Check the glove and try again.");
        return;
      }
      const q = meanRotation(qs);
      anchors.push({ location: LOCATION_STEPS[i].location, q: [q.x, q.y, q.z, q.w] });
    }
    setStep(null);
    saveAnchors(hand, anchors);
    onDone();
  }

  const current = step === null ? null : LOCATION_STEPS[step];
  return (
    <div className="w-full max-w-sm rounded-[var(--radius-card)] border border-hairline bg-surface p-5 text-left shadow-lg" role="dialog" aria-label="Calibrate hand location">
      {current ? (
        <div role="status" aria-live="polite">
          <p className="text-sm text-ink-muted">
            Spot {step! + 1} of {LOCATION_STEPS.length}
          </p>
          <p className="mt-0.5 font-display text-heading font-bold text-ink">{current.title}</p>
          <p className="mt-1 text-sm text-ink-muted">{current.detail}</p>
          <p className="mt-4 font-display text-[3rem] font-extrabold leading-none text-ink tabular">{holding ? "Hold still" : count}</p>
        </div>
      ) : (
        <>
          <p className="font-display text-heading font-bold text-ink">Calibrate where your hand is</p>
          <p className="mt-1.5 text-sm text-ink-muted">
            The glove can tell how your hand is turned, not where it is. Hold your hand the way you naturally sign at each
            spot, about 25 seconds in all, and the 3D hand will learn which spot you're at.
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink">
            {LOCATION_STEPS.map((s) => (
              <li key={s.location}>{s.title}</li>
            ))}
          </ol>
          {error && (
            <p className="mt-3 rounded-[var(--radius-control)] bg-danger-wash px-3 py-2 text-sm font-semibold text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <Button onClick={() => void run()}>Start</Button>
            {onCancel && (
              <Button variant="ghost" onClick={onCancel}>
                Cancel
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Motion calibration: two held poses tell the app how the motion sensor sits on this glove,
 * so every twist and tilt of the 3D hand turns the right way. Saved per glove in this browser.
 *
 *  1. Hand flat in front of you, palm down       → the back of the hand.
 *  2. Hand up, fingers up, palm facing the screen → the finger direction.
 * It ends in pose 2 on purpose: that's "facing the screen", so the 3D hand's heading is set
 * from it right away (onDone runs while the hand is still held there).
 */
import { useState } from "react";
import { Vector3 } from "three";
import { useSensor } from "../context/SensorContext";
import { mountFromPoses, saveMount, type Mount } from "../lib/handPose";
import { Button } from "./common";

const COUNTDOWN_S = 3;
const HOLD_MS = 1200;
const SAMPLE_MS = 40;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const STEPS = [
  { title: "Hand flat, palm down", detail: "Fingers pointing at the screen, like resting on a table." },
  { title: "Hand up, palm facing the screen", detail: "Fingers pointing at the ceiling, like a wave hello. Keep holding it until it says done." },
];

export default function MotionCalibration({ onDone, onCancel }: { onDone: (m: Mount) => void; onCancel?: () => void }) {
  const { latest, setup } = useSensor();
  const hand = setup.dominant;
  const [step, setStep] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [holding, setHolding] = useState(false);
  const [error, setError] = useState("");

  /** Average accelerometer reading (the "up" direction, in sensor axes) while the pose is held. */
  async function hold(): Promise<Vector3 | null> {
    const sum = new Vector3();
    let n = 0;
    for (let t = 0; t < HOLD_MS; t += SAMPLE_MS) {
      const imu = latest(hand).imu;
      if (imu[0] || imu[1] || imu[2]) {
        sum.add(new Vector3(imu[0], imu[1], imu[2]));
        n++;
      }
      await wait(SAMPLE_MS);
    }
    return n > 5 ? sum.divideScalar(n) : null;
  }

  async function run() {
    setError("");
    const ups: Vector3[] = [];
    for (let i = 0; i < STEPS.length; i++) {
      setStep(i);
      setHolding(false);
      for (let c = COUNTDOWN_S; c > 0; c--) {
        setCount(c);
        await wait(1000);
      }
      setHolding(true);
      const up = await hold();
      if (!up) {
        setStep(null);
        setError("The motion sensor isn't sending data. Check the glove and try again.");
        return;
      }
      ups.push(up);
    }
    setStep(null);
    const mount = mountFromPoses(ups[1], ups[0], hand);
    if (!mount) {
      setError("The two poses looked the same. Turn your hand from fingers-up to flat palm-down, and try again.");
      return;
    }
    saveMount(hand, mount);
    onDone(mount);
  }

  const current = step === null ? null : STEPS[step];
  return (
    <div className="w-full max-w-sm rounded-[var(--radius-card)] border border-hairline bg-surface p-5 text-left shadow-lg" role="dialog" aria-label="Calibrate motion">
      {current ? (
        <div role="status" aria-live="polite">
          <p className="text-sm text-ink-muted">Pose {step! + 1} of 2</p>
          <p className="mt-0.5 font-display text-heading font-bold text-ink">{current.title}</p>
          <p className="mt-1 text-sm text-ink-muted">{current.detail}</p>
          <p className="mt-4 font-display text-[3rem] font-extrabold leading-none text-ink tabular">{holding ? "Hold still" : count}</p>
        </div>
      ) : (
        <>
          <p className="font-display text-heading font-bold text-ink">Calibrate motion</p>
          <p className="mt-1.5 text-sm text-ink-muted">
            Two poses, about 10 seconds. It teaches the app how the motion sensor sits on your glove, so the 3D hand turns
            and tilts the way yours does.
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink">
            {STEPS.map((s) => (
              <li key={s.title}>{s.title}</li>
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

/**
 * The live hand drawing, turned and tilted in 3D to match the real hand
 * (lib/handOrientation). Needs a one-time setup so the app knows how the
 * motion sensor sits on the glove.
 */
import { useEffect, useRef, useState } from "react";
import { Crosshair, Move3d, RotateCcw } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import type { Frame, Vec3 } from "../lib/imu";
import { HandTracker, loadMount, meanAcc, mountFromPoses, saveMount, type HandMount } from "../lib/handOrientation";
import HandDiagram from "./HandDiagram";
import { Button } from "./common";

const COUNTDOWN_S = 3;
const CAPTURE_MS = 500; // average the last half second of each pose

type Step = { pose: "upright" | "tilted"; secondsLeft: number };

const POSE_TEXT = {
  upright: "Hold your hand up, fingers to the ceiling, palm facing the screen.",
  tilted: "Now tip your fingertips to the right, about 45°, and hold.",
};

export default function MovingHand({ bends, className = "" }: { bends: number[]; className?: string }) {
  const { subscribe, imuLive } = useSensor();
  const [mount, setMount] = useState<HandMount | null>(loadMount);
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState("");
  const handRef = useRef<HTMLDivElement>(null);
  const tracker = useRef<HandTracker | null>(null);
  const recent = useRef<Frame[]>([]);

  // Keep the last half second for setup captures, and drive the drawing.
  useEffect(() => {
    tracker.current = mount ? new HandTracker(mount) : null;
    const unsubscribe = subscribe((f) => {
      recent.current.push(f);
      while (recent.current.length && recent.current[0].t < f.t - CAPTURE_MS) recent.current.shift();
      tracker.current?.update(f);
    });
    let frame = requestAnimationFrame(function draw() {
      if (handRef.current) handRef.current.style.transform = tracker.current?.cssTransform() ?? "";
      frame = requestAnimationFrame(draw);
    });
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
    };
  }, [subscribe, mount]);

  // Setup: count down each pose, then capture it.
  const upright = useRef<Vec3 | null>(null);
  useEffect(() => {
    if (!step) return;
    if (step.secondsLeft > 0) {
      const timer = setTimeout(() => setStep({ ...step, secondsLeft: step.secondsLeft - 1 }), 1000);
      return () => clearTimeout(timer);
    }
    const acc = meanAcc(recent.current);
    if (step.pose === "upright") {
      upright.current = acc;
      setStep({ pose: "tilted", secondsLeft: COUNTDOWN_S });
      return;
    }
    try {
      const m = mountFromPoses(upright.current!, acc);
      saveMount(m);
      setMount(m);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Setup failed. Try again.");
    }
    setStep(null);
  }, [step]);

  const startSetup = () => {
    setError("");
    setStep({ pose: "upright", secondsLeft: COUNTDOWN_S });
  };

  return (
    <div className={className}>
      <div className="relative mx-auto w-32 sm:w-36" style={{ perspective: "600px" }}>
        <div ref={handRef} style={{ transformOrigin: "50% 80%", willChange: "transform" }}>
          <HandDiagram bends={bends} className="w-full" label="Live view of your hand from the glove" />
        </div>
      </div>

      <div className="mt-4 text-center">
        {step ? (
          <p className="text-sm text-ink" aria-live="polite">
            <span className="font-semibold">{step.pose === "upright" ? "1 of 2" : "2 of 2"}:</span> {POSE_TEXT[step.pose]}{" "}
            <span className="tabular font-semibold">{step.secondsLeft || "…"}</span>
          </p>
        ) : !imuLive ? (
          <p className="text-sm text-ink-muted">The motion sensor isn't sending data, so the hand can't turn.</p>
        ) : mount ? (
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => tracker.current?.recenter()}>
              <Crosshair className="h-4 w-4" aria-hidden /> Re-center
            </Button>
            <Button variant="ghost" size="sm" onClick={startSetup}>
              <RotateCcw className="h-4 w-4" aria-hidden /> Set up again
            </Button>
          </div>
        ) : (
          <Button variant="secondary" size="sm" onClick={startSetup}>
            <Move3d className="h-4 w-4" aria-hidden /> Show hand movement
          </Button>
        )}
        {error && <p className="mt-2 text-sm text-warn">{error}</p>}
        {mount && !step && imuLive && (
          <p className="mt-2 text-xs text-ink-muted">Re-center with your hand up, palm to the screen, if it drifts.</p>
        )}
      </div>
    </div>
  );
}

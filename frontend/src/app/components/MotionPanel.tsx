/**
 * Shows the hand's movement the way the J/Z detector sees it: a live graph of
 * how fast the hand is turning, and a checklist per letter of the conditions
 * it needs. The gyro measures rotation, not position, so this graphs speed
 * rather than drawing the path of the hand.
 */
import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { mag3, motionChecks, type MotionCheck } from "../lib/imu";
import { MOVING_DPS, type MotionState } from "../lib/useMotionLetters";
import { Card } from "./common";

const HISTORY_MS = 4000;
const MIN_SCALE_DPS = 150;

export default function MotionPanel({ motion }: { motion: MotionState }) {
  const { subscribe, imuLive } = useSensor();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const history = useRef<{ t: number; speed: number }[]>([]);
  const detectionsRef = useRef(motion.detections);
  detectionsRef.current = motion.detections;

  useEffect(() => {
    const unsubscribe = subscribe((f) => {
      history.current.push({ t: f.t, speed: mag3(f.gyr) });
      const cutoff = f.t - HISTORY_MS;
      while (history.current.length && history.current[0].t < cutoff) history.current.shift();
    });
    let frame = requestAnimationFrame(function draw() {
      paint(canvasRef.current, history.current, detectionsRef.current);
      frame = requestAnimationFrame(draw);
    });
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
      history.current = [];
    };
  }, [subscribe]);

  const checks = motion.features ? motionChecks(motion.features) : null;
  const speed = motion.features?.gyroRms ?? 0;

  return (
    <Card
      className="order-4 lg:col-span-2"
      title="Movement"
      description="J and Z are read from how your hand turns. Each needs its handshape plus the motion below."
    >
      {!imuLive ? (
        <p className="text-sm text-warn">The motion sensor isn't sending data, so J and Z can't be read. Check its wiring.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <figure>
            <div className="flex items-baseline justify-between gap-3">
              <figcaption className="text-sm font-semibold text-ink">Hand speed, last 4 s</figcaption>
              <span className="text-sm tabular text-ink-muted">
                {Math.round(speed)}°/s · {motion.moving ? "moving" : "still"}
              </span>
            </div>
            <canvas
              ref={canvasRef}
              className="mt-2 h-36 w-full"
              role="img"
              aria-label={`Hand turning at ${Math.round(speed)} degrees per second, ${motion.moving ? "moving" : "still"}.`}
            />
          </figure>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
            {(["J", "Z"] as const).map((letter) => (
              <LetterChecks key={letter} letter={letter} checks={checks?.[letter] ?? null} />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function LetterChecks({ letter, checks }: { letter: string; checks: MotionCheck[] | null }) {
  const ready = !!checks && checks.every((c) => c.ok);
  return (
    <div className={`rounded-[var(--radius-control)] border p-3 ${ready ? "border-ok/40 bg-ok-wash" : "border-hairline"}`}>
      <p className="font-display text-heading font-bold text-ink">{letter}</p>
      <ul className="mt-1 space-y-1">
        {(checks ?? []).map((c) => (
          <li key={c.name} className="flex items-center gap-2 text-sm">
            {c.ok ? <Check className="h-4 w-4 shrink-0 text-ok" aria-label="met" /> : <X className="h-4 w-4 shrink-0 text-ink-faint" aria-label="not met" />}
            <span className="text-ink">{c.name}</span>
            {c.unit !== "" || c.need > 1 ? (
              <span className="ml-auto tabular text-ink-muted">
                {Math.round(c.value)}
                {c.unit} / {c.need}
                {c.unit}
              </span>
            ) : null}
          </li>
        ))}
        {!checks && <li className="text-sm text-ink-muted">Waiting for data…</li>}
      </ul>
    </div>
  );
}

/** Draws the speed line, the "moving" threshold and J/Z markers. */
function paint(
  canvas: HTMLCanvasElement | null,
  points: { t: number; speed: number }[],
  detections: MotionState["detections"],
) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const css = getComputedStyle(canvas);
  const color = (name: string) => css.getPropertyValue(name).trim();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const now = points.length ? points[points.length - 1].t : performance.now();
  const peak = Math.max(MIN_SCALE_DPS, ...points.map((p) => p.speed));
  const top = 14;
  const bottom = h - 2;
  const x = (t: number) => ((t - (now - HISTORY_MS)) / HISTORY_MS) * w;
  const y = (v: number) => bottom - (v / peak) * (bottom - top);
  ctx.font = `12px ${color("--font-sans") || "sans-serif"}`;

  // Baseline and the "moving" threshold.
  ctx.strokeStyle = color("--hairline");
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, bottom + 0.5);
  ctx.lineTo(w, bottom + 0.5);
  ctx.stroke();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = color("--ink-faint");
  ctx.beginPath();
  ctx.moveTo(0, Math.round(y(MOVING_DPS)) + 0.5);
  ctx.lineTo(w, Math.round(y(MOVING_DPS)) + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = color("--ink-muted");
  ctx.textAlign = "left";
  ctx.fillText(`moving (${MOVING_DPS}°/s)`, 4, y(MOVING_DPS) - 4);

  // J/Z read moments.
  for (const d of detections) {
    if (d.t < now - HISTORY_MS) continue;
    const dx = Math.round(x(d.t)) + 0.5;
    ctx.strokeStyle = color("--ok");
    ctx.beginPath();
    ctx.moveTo(dx, top);
    ctx.lineTo(dx, bottom);
    ctx.stroke();
    ctx.fillStyle = color("--ok");
    ctx.textAlign = "center";
    ctx.font = `bold 13px ${color("--font-display") || "sans-serif"}`;
    ctx.fillText(d.letter, dx, top - 2);
  }

  // Speed line.
  if (points.length > 1) {
    ctx.strokeStyle = color("--ink");
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(x(p.t), y(p.speed)) : ctx.moveTo(x(p.t), y(p.speed))));
    ctx.stroke();
  }
}

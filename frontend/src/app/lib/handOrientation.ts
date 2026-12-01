/**
 * Which way the hand is facing, from the 9-axis sensor, so the drawn hand can
 * turn and tilt with the real one.
 *
 * The sensor sits at a different angle on each glove build (the Oct 24 and
 * Nov 13 recordings have different "up" axes), so its axes are first mapped
 * to the hand with a two-pose setup: fingers up, then tilted right.
 *
 * Tracking: the gyro turns the hand frame every packet; gravity from the
 * accelerometer slowly pulls the tilt back so it doesn't drift. Turning
 * around the vertical axis (heading) can't be checked against gravity, so it
 * drifts slowly; "Re-center" resets it.
 */
import type { Frame, Vec3 } from "./imu";

/** The hand's axes, as unit vectors in the sensor's own frame. */
export type HandMount = {
  /** Toward the thumb side when the hand is upright, palm to the screen: screen right. */
  right: Vec3;
  /** Toward the fingertips. */
  up: Vec3;
  /** Out of the back of the hand, toward you. */
  out: Vec3;
};

type Mat3 = [Vec3, Vec3, Vec3]; // rows

const STORAGE_KEY = "bridge-hand-mount-v1";
const GRAVITY_PULL = 0.02; // per packet, ~1 s to settle at 50 Hz
const GRAVITY_TRUST_MG = 150; // only trust the accelerometer when it reads close to 1 g
const MIN_SETUP_TILT_DEG = 25;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a: Vec3): Vec3 => scale(a, 1 / (Math.hypot(...a) || 1));

const identity = (): Mat3 => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

function mul(a: Mat3, b: Mat3): Mat3 {
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j])) as Mat3;
}

/** Rotation by the vector v (axis × angle in radians), Rodrigues' formula. */
function rotation(v: Vec3): Mat3 {
  const th = Math.hypot(...v);
  if (th < 1e-9) return identity();
  const [x, y, z] = scale(v, 1 / th);
  const s = Math.sin(th);
  const c = 1 - Math.cos(th);
  return [
    [1 + c * (x * x - 1), -s * z + c * x * y, s * y + c * x * z],
    [s * z + c * x * y, 1 + c * (y * y - 1), -s * x + c * y * z],
    [-s * y + c * x * z, s * x + c * y * z, 1 + c * (z * z - 1)],
  ];
}

/** Keep the matrix a pure rotation despite rounding. */
function orthonormalize(m: Mat3): Mat3 {
  const c0 = norm([m[0][0], m[1][0], m[2][0]]);
  let c1: Vec3 = [m[0][1], m[1][1], m[2][1]];
  c1 = norm(sub(c1, scale(c0, dot(c0, c1))));
  const c2 = cross(c0, c1);
  return [0, 1, 2].map((i) => [c0[i], c1[i], c2[i]]) as Mat3;
}

/** Average accelerometer reading (the "up" direction while still). */
export function meanAcc(frames: Frame[]): Vec3 {
  const s: Vec3 = [0, 0, 0];
  for (const f of frames) for (let a = 0; a < 3; a++) s[a] += f.acc[a];
  return frames.length ? scale(s, 1 / frames.length) : s;
}

/**
 * Builds the mount from two still poses: `upright` (fingers up, palm to the
 * screen) and `tiltedRight` (same, fingertips tipped to the right).
 * Throws if the tilt was too small to tell the axes apart.
 */
export function mountFromPoses(upright: Vec3, tiltedRight: Vec3): HandMount {
  const up = norm(upright);
  const t = norm(tiltedRight);
  const tiltDeg = (Math.acos(Math.max(-1, Math.min(1, dot(up, t)))) * 180) / Math.PI;
  if (tiltDeg < MIN_SETUP_TILT_DEG) throw new Error(`Only ${Math.round(tiltDeg)}° of tilt. Tip your hand further to the right.`);
  // Tipped right by θ, "up" reads cosθ·up − sinθ·right in the hand's frame.
  const right = norm(scale(sub(t, scale(up, dot(t, up))), -1));
  return { right, up, out: cross(right, up) };
}

export function loadMount(): HandMount | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const m = raw ? (JSON.parse(raw) as HandMount) : null;
    return m && Array.isArray(m.right) && Array.isArray(m.up) && Array.isArray(m.out) ? m : null;
  } catch {
    return null;
  }
}

export function saveMount(m: HandMount | null) {
  try {
    if (m) localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage blocked: the setup lasts for this visit only */
  }
}

/**
 * Tracks the hand's orientation. `matrix` columns are the hand's right / up /
 * out axes in screen terms (x right, y up, z toward you); identity = upright,
 * palm to the screen.
 */
export class HandTracker {
  matrix: Mat3 = identity();
  private lastT: number | null = null;

  constructor(private mount: HandMount) {}

  recenter() {
    this.matrix = identity();
  }

  private toHand(v: Vec3): Vec3 {
    return [dot(v, this.mount.right), dot(v, this.mount.up), dot(v, this.mount.out)];
  }

  update(f: Frame) {
    const dt = this.lastT === null ? 0 : Math.min((f.t - this.lastT) / 1000, 0.1);
    this.lastT = f.t;
    // Gyro: turn the hand frame by what it measured (deg/s → rad).
    const w = this.toHand(scale(f.gyr, (Math.PI / 180) * dt));
    let m = mul(this.matrix, rotation(w));
    // Gravity: nudge the predicted "up" toward the measured one.
    const g = Math.hypot(...f.acc);
    if (Math.abs(g - 1000) < GRAVITY_TRUST_MG) {
      const measured = norm(this.toHand(f.acc));
      const predicted: Vec3 = [m[1][0], m[1][1], m[1][2]];
      m = mul(m, rotation(scale(cross(measured, predicted), GRAVITY_PULL)));
    }
    this.matrix = orthonormalize(m);
  }

  /** CSS transform for the drawn hand (CSS y points down, so flip y). */
  cssTransform(): string {
    const m = this.matrix;
    const c = (i: number, j: number) => m[i][j] * (i === 1 ? -1 : 1) * (j === 1 ? -1 : 1);
    return `matrix3d(${c(0, 0)},${c(1, 0)},${c(2, 0)},0,${c(0, 1)},${c(1, 1)},${c(2, 1)},0,${c(0, 2)},${c(1, 2)},${c(2, 2)},0,0,0,0,1)`;
  }
}

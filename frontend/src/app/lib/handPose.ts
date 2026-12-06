/**
 * Live hand pose for the 3D hand: finger curls from the flex sensors and the hand's
 * orientation from the ICM-20948 (accelerometer + gyroscope; the magnetometer is too
 * disturbed by the glove's own electronics to trust for heading).
 *
 * Orientation is a Mahony complementary filter: the gyro is integrated for fast,
 * smooth rotation, and gravity from the accelerometer slowly pulls roll and pitch
 * back so they never drift. Heading (turning left/right) has no absolute reference
 * without the magnetometer, so "Reset position" sets which way is straight ahead.
 * How the sensor sits on the glove (its mounting) comes from the recordings or from the
 * two-pose motion calibration; see Mount below.
 *
 * Frames:
 *  - sensor: the ICM-20948's own X/Y/Z axes (acc in mg, gyro in deg/s).
 *  - world:  the filter's frame, Z up.
 *  - hand:   X the wearer's right (with the palm forward), Y along the fingers, Z out of the back.
 *  - wearer: X to the wearer's right, Y up, Z toward the wearer. Hand up, fingers up, palm
 *            facing the screen is the identity here.
 *  - model:  three.js scene. The model is the wearer's hand seen in a mirror, so the
 *            palm faces the viewer.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import { rawToBendNormalized, rawToBendUncalibrated } from "./flexCalibrationStorage";
import type { FlexCalibration } from "./imu";

const DEG = Math.PI / 180;
const Z = new Vector3(0, 0, 1);

/** Filter gains: how hard gravity pulls roll/pitch back, and how fast gyro bias is learned. */
const KP = 1.0;
const KI = 0.01;
/**
 * How much the accelerometer is trusted for tilt: fully at 1 g, fading to nothing this far from
 * it (the hand is accelerating). A gradual fade, not on/off, so the hand doesn't twitch as the
 * correction cuts in and out during a movement.
 */
const ACC_TRUST_BAND = 0.2;
/** After the bias is removed, rotation slower than this (deg/s) is sensor noise: treated as still. */
const GYRO_DEADBAND_DPS = 1.2;
/** While the hand is still, the gyro's offset keeps being re-learned this slowly (it drifts with heat). */
const BIAS_TRACK_RATE = 0.01;
/** A gap in packets longer than this (s) isn't integrated, so a dropout doesn't spin the hand. */
const MAX_DT_S = 0.1;
/** Gyro bias is averaged over the first stretch of still readings after (re)connecting. */
const BIAS_SAMPLES = 60;
const BIAS_STILL_DPS = 6;

export class OrientationFilter {
  /** Sensor → world. */
  readonly q = new Quaternion();
  private started = false;
  private lastT: number | null = null;
  private readonly integral = new Vector3();
  private readonly bias = new Vector3();
  private readonly biasSum = new Vector3();
  private biasCount = 0;
  private biasDone = false;
  // Scratch objects, so a 50 Hz update doesn't allocate.
  private readonly a = new Vector3();
  private readonly w = new Vector3();
  private readonly up = new Vector3();
  private readonly e = new Vector3();
  private readonly qInv = new Quaternion();
  private readonly dq = new Quaternion();

  reset() {
    this.started = false;
    this.lastT = null;
    this.integral.set(0, 0, 0);
    this.bias.set(0, 0, 0);
    this.biasSum.set(0, 0, 0);
    this.biasCount = 0;
    this.biasDone = false;
  }

  get ready() {
    return this.started;
  }

  /** World up, in sensor coordinates (the filter's estimate of gravity's direction). */
  upInSensor(out = new Vector3()): Vector3 {
    return out.copy(Z).applyQuaternion(this.qInv.copy(this.q).invert());
  }

  /** One IMU packet: acc in mg, gyro in deg/s, `t` in ms. */
  update(t: number, acc: ArrayLike<number>, gyr: ArrayLike<number>) {
    const a = this.a.set(acc[0], acc[1], acc[2]);
    const g = a.length();
    if (!Number.isFinite(g) || g < 1e-3) return; // no IMU data in this packet
    a.divideScalar(g);

    if (!this.started) {
      // Start already level, from the first gravity reading: no slow swing into place.
      this.q.setFromUnitVectors(a, Z);
      this.started = true;
      this.lastT = t;
      return;
    }

    const dt = Math.min(Math.max((t - (this.lastT ?? t)) / 1000, 0), MAX_DT_S);
    this.lastT = t;
    if (dt === 0) return;

    // Learn the gyro's resting offset while the hand is still, so heading doesn't creep.
    if (!this.biasDone) {
      const still = Math.hypot(gyr[0], gyr[1], gyr[2]) < BIAS_STILL_DPS;
      if (still) {
        this.biasSum.x += gyr[0];
        this.biasSum.y += gyr[1];
        this.biasSum.z += gyr[2];
        if (++this.biasCount >= BIAS_SAMPLES) {
          this.bias.copy(this.biasSum).divideScalar(this.biasCount);
          this.biasDone = true;
        }
      } else {
        this.biasSum.set(0, 0, 0);
        this.biasCount = 0;
      }
    } else if (Math.hypot(gyr[0] - this.bias.x, gyr[1] - this.bias.y, gyr[2] - this.bias.z) < BIAS_STILL_DPS / 2) {
      this.bias.x += (gyr[0] - this.bias.x) * BIAS_TRACK_RATE;
      this.bias.y += (gyr[1] - this.bias.y) * BIAS_TRACK_RATE;
      this.bias.z += (gyr[2] - this.bias.z) * BIAS_TRACK_RATE;
    }

    const w = this.w.set(gyr[0] - this.bias.x, gyr[1] - this.bias.y, gyr[2] - this.bias.z);
    if (w.length() < GYRO_DEADBAND_DPS) w.set(0, 0, 0);
    w.multiplyScalar(DEG);

    // Gravity correction: rotate the estimate so its "up" moves toward the measured one.
    const trust = Math.max(0, 1 - Math.abs(g / 1000 - 1) / ACC_TRUST_BAND);
    if (trust > 0) {
      const up = this.upInSensor(this.up);
      const e = this.e.crossVectors(a, up).multiplyScalar(trust);
      this.integral.addScaledVector(e, KI * dt);
      w.addScaledVector(e, KP).add(this.integral);
    }

    const angle = w.length() * dt;
    if (angle > 1e-9) {
      this.dq.setFromAxisAngle(w.normalize(), angle);
      this.q.multiply(this.dq).normalize();
    }
  }
}

/**
 * Hand movement (not just rotation) from the accelerometer: gravity is removed using the
 * filter's orientation, and what's left is integrated twice. Plain double integration drifts
 * away within a second, so both the speed and the position leak back toward rest. The result
 * isn't a measured distance, but a circle or a tap at the chest reads as one on screen.
 */
const G_MS2 = 9.80665 / 1000; // mg → m/s²
const LINEAR_DEADBAND = 0.25; // m/s²: below this it's sensor noise, not movement
const VELOCITY_LEAK_S = 0.45;
const POSITION_LEAK_S = 0.7;
const MAX_OFFSET_M = 0.28;
/** Gyro and accelerometer this quiet = the hand is held still. */
const STILL_DPS = 15;
const STILL_MG = 60;
const STILL_VELOCITY_LEAK_S = 0.08;

/**
 * How the sensor sits on the glove, in the sensor's own axes:
 *  - `finger`: the direction the fingers point (wrist → fingertips),
 *  - `radial`: the thumb side of the hand (square to the fingers).
 */
export type Mount = { finger: [number, number, number]; radial: [number, number, number] };

/**
 * The current glove, measured from the team's recordings (Nov 27 – Dec 2 sessions): the
 * sensor's X axis runs along the fingers, and the thumb side is (0, 0.8, -0.6), the chip
 * rolled about 37° around the fingers. Recalibrating motion (two poses) replaces it per glove.
 */
export const DEFAULT_MOUNT: Mount = { finger: [0.97, -0.15, -0.15], radial: [0, 0.8, -0.6] };

/** World (Z up) → wearer (Y up, Z toward the wearer), before the heading is applied. */
const WORLD_TO_WEARER = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const Y_UP = new Vector3(0, 1, 0);
const HAND_AXES = [new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(1, 0, 0)];

/** Reflection across the screen plane, the mirror the hand is shown in (its own inverse). */
function mirror(q: Quaternion): Quaternion {
  return q.set(-q.x, -q.y, q.z, q.w);
}

/** Hand → sensor rotation for a mounting (hand axes: X wearer's right, Y fingers, Z back of hand). */
export function mountRotation(m: Mount, hand: "L" | "R"): Quaternion {
  const y = new Vector3(...m.finger).normalize();
  const r = new Vector3(...m.radial);
  r.addScaledVector(y, -r.dot(y)).normalize();
  // Palm forward, fingers up: a left hand's thumb points to the wearer's right, a right hand's to the left.
  const x = hand === "L" ? r : r.negate();
  const z = new Vector3().crossVectors(x, y).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

/**
 * Turns the filter's sensor orientation into the hand's rotation for the model.
 *
 * Tilt is absolute: gravity says which way the fingers point and how the hand leans, through
 * the glove's mounting. Only heading (which way the wearer faces) has no reference, so
 * `setNeutral()` turns the scene about the vertical until the hand matches a known pose.
 */
export class HandOrientation {
  readonly filter = new OrientationFilter();
  private mountQ = mountRotation(DEFAULT_MOUNT, "L");
  /** World → wearer, heading included; null until a neutral pose sets the heading. */
  private toWearer: Quaternion | null = null;
  private readonly vel = new Vector3();
  private readonly pos = new Vector3();
  private readonly lin = new Vector3();
  private motionT: number | null = null;

  get hasNeutral() {
    return this.toWearer !== null;
  }

  setMount(m: Mount, hand: "L" | "R") {
    this.mountQ = mountRotation(m, hand);
  }

  reset() {
    this.filter.reset();
    this.toWearer = null;
    this.vel.set(0, 0, 0);
    this.pos.set(0, 0, 0);
    this.motionT = null;
  }

  /** The hand's orientation in the filter's world frame (hand → world). */
  private handInWorld(out: Quaternion): Quaternion {
    return out.copy(this.filter.q).multiply(this.mountQ);
  }

  /**
   * Sets the heading so the hand matches `targetModel` (a model-space rotation; identity =
   * fingers up, palm toward the viewer). Tilt isn't changed: it always comes from gravity.
   */
  setNeutral(targetModel: Quaternion = new Quaternion()) {
    if (!this.filter.ready) return;
    this.vel.set(0, 0, 0);
    this.pos.set(0, 0, 0);
    const now = this.handInWorld(new Quaternion()).premultiply(WORLD_TO_WEARER);
    const target = mirror(targetModel.clone());
    // Compare the hand axis that lies most level in both, by its compass direction.
    let best = -1;
    let yaw = 0;
    for (const axis of HAND_AXES) {
      const u = axis.clone().applyQuaternion(now);
      const v = axis.clone().applyQuaternion(target);
      const level = Math.min(Math.hypot(u.x, u.z), Math.hypot(v.x, v.z));
      if (level > best) {
        best = level;
        yaw = Math.atan2(v.x, v.z) - Math.atan2(u.x, u.z);
      }
    }
    this.toWearer = new Quaternion().setFromAxisAngle(Y_UP, yaw).multiply(WORLD_TO_WEARER);
  }

  /** The model's rotation now (written into `out`): the wearer's hand, seen in a mirror. */
  modelRotation(out: Quaternion): Quaternion {
    if (!this.toWearer || !this.filter.ready) return out.identity();
    this.handInWorld(out).premultiply(this.toWearer);
    return mirror(out).normalize();
  }

  /** One packet's movement (call after filter.update). acc in mg, gyro in deg/s, t in ms. */
  updateMotion(t: number, acc: ArrayLike<number>, gyr: ArrayLike<number>) {
    if (!this.filter.ready || !(acc[0] || acc[1] || acc[2])) return;
    const dt = Math.min(Math.max((t - (this.motionT ?? t)) / 1000, 0), MAX_DT_S);
    this.motionT = t;
    if (dt === 0) return;
    const a = this.lin.set(acc[0], acc[1], acc[2]);
    const still = Math.hypot(gyr[0], gyr[1], gyr[2]) < STILL_DPS && Math.abs(a.length() - 1000) < STILL_MG;
    a.applyQuaternion(this.filter.q);
    a.z -= 1000;
    a.multiplyScalar(G_MS2);
    if (still || a.length() < LINEAR_DEADBAND) a.set(0, 0, 0);
    // A still hand isn't moving: let the speed die out fast so the position can't creep.
    this.vel.multiplyScalar(Math.exp(-dt / (still ? STILL_VELOCITY_LEAK_S : VELOCITY_LEAK_S))).addScaledVector(a, dt);
    this.pos.multiplyScalar(Math.exp(-dt / POSITION_LEAK_S)).addScaledVector(this.vel, dt);
    if (this.pos.length() > MAX_OFFSET_M) this.pos.setLength(MAX_OFFSET_M);
  }

  /** How far the hand has moved from rest, in metres, in model axes (mirrored like the rotation). */
  modelOffset(out: Vector3): Vector3 {
    if (!this.toWearer) return out.set(0, 0, 0);
    out.copy(this.pos).applyQuaternion(this.toWearer);
    out.z = -out.z;
    return out;
  }
}

/**
 * Finger bends 0 (straight) to 1 (fist) from raw flex readings, using the glove's calibration.
 * A reading of 0 means the sensor lost contact. On this glove that happens when a finger is
 * bent hard (a cracked sensor or loose joint opens up at full bend: see data_collected/README),
 * so 0 is drawn as fully bent rather than left wherever the finger last was.
 */
export function bendsFromRaw(raw: ArrayLike<number>, calibration: FlexCalibration | null, last: number[]): number[] {
  const out = last.slice();
  for (let i = 0; i < 5; i++) {
    const r = raw[i];
    out[i] = !r ? 1 : calibration ? rawToBendNormalized(r, calibration.open[i], calibration.closed[i]) : rawToBendUncalibrated(r);
  }
  return out;
}

// ── Motion calibration: two held poses give the glove's mounting ────────────────────────

const MOUNT_KEY = (hand: "L" | "R") => `bridge-motion-mount-${hand}`;

export function loadMount(hand: "L" | "R"): Mount | null {
  try {
    const m = JSON.parse(localStorage.getItem(MOUNT_KEY(hand)) ?? "null");
    return m?.finger?.length === 3 && m?.radial?.length === 3 ? m : null;
  } catch {
    return null;
  }
}

export function saveMount(hand: "L" | "R", m: Mount | null) {
  try {
    if (m) localStorage.setItem(MOUNT_KEY(hand), JSON.stringify(m));
    else localStorage.removeItem(MOUNT_KEY(hand));
  } catch {
    /* ignore */
  }
}

/**
 * The mounting from two held poses' accelerometer readings (each one points up, in sensor axes):
 * `fingersUp` with the hand up, fingers up, palm toward the screen, and `palmDown` with the hand
 * flat, palm down (so the back of the hand faces up). Null if the two poses weren't different enough.
 */
export function mountFromPoses(fingersUp: Vector3, palmDown: Vector3, hand: "L" | "R"): Mount | null {
  const y = fingersUp.clone().normalize();
  const back = palmDown.clone().normalize();
  back.addScaledVector(y, -back.dot(y));
  if (back.length() < 0.5) return null; // the hand didn't turn far enough between the poses
  back.normalize();
  const right = new Vector3().crossVectors(y, back).normalize(); // hand X = Y × Z
  const radial = hand === "L" ? right : right.negate();
  return { finger: [y.x, y.y, y.z], radial: [radial.x, radial.y, radial.z] };
}

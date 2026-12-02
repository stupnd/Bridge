/**
 * Feature extraction for the glove sign model: a TypeScript copy of ml/features.py.
 *
 * The model (ml/models/sign_model.onnx) was trained on these exact 35 numbers, so
 * any change here must match ml/features.py (and the copy on the Raspberry Pi).
 * Kept free of imports so it can be checked against Python in Node.
 *
 * A window is a list of packets: t (ms), 5 raw flex values, acc (mg), gyro (deg/s).
 * Finger order: thumb, index, middle, ring, pinky. The magnetometer is not used.
 */

export type WindowFrame = { t: number; fingers: number[]; acc: number[]; gyr: number[] };

const REVERSAL_DEADBAND_DPS = 30; // same as frontend/src/app/lib/imu.ts
const MAX_DT_S = 0.1; // cap gaps from dropped packets when integrating the gyro

/** Raw ADC -> 0..1 bend for one finger, same as bend_from_raw() in features.py. */
function bend(raw: number, open: number, closed: number): number {
  const span = closed - open;
  const b = Math.abs(span) < 1 ? 1 - raw / 4095 : (raw - open) / span;
  return Math.min(1, Math.max(0, b));
}

/**
 * Raw flex values per finger with readings of exactly 0 (a broken connection, not
 * a bent finger) replaced by that finger's last good reading; zeros at the start
 * take the first good reading. A finger that is 0 throughout is left as it is.
 * Same as fill_dropouts() in features.py.
 */
export function fillDropouts(frames: WindowFrame[]): number[][] {
  return [0, 1, 2, 3, 4].map((j) => {
    const col = frames.map((f) => f.fingers[j]);
    const first = col.find((v) => v !== 0);
    if (first === undefined) return col;
    let last = first;
    return col.map((v) => (v !== 0 ? (last = v) : last));
  });
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const std = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const norm = (v: number[]) => Math.hypot(...v);

/** The 35 features for one window (at least 2 packets), in FEATURE_NAMES order. */
export function windowFeatures(frames: WindowFrame[], open: number[], closed: number[]): Float32Array {
  const raw = fillDropouts(frames);
  const bends = raw.map((col, j) => col.map((r) => bend(r, open[j], closed[j])));

  const out: number[] = [];
  out.push(...bends.map(mean), ...bends.map(std));
  const mins = bends.map((b) => Math.min(...b));
  const maxs = bends.map((b) => Math.max(...b));
  out.push(...mins, ...maxs, Math.max(...maxs.map((m, j) => m - mins[j])));

  // Gravity direction: the mean accelerometer reading as a unit vector.
  const accMean = [0, 1, 2].map((a) => mean(frames.map((f) => f.acc[a])));
  const g = norm(accMean) || 1;
  out.push(...accMean.map((v) => v / g));

  const gmag = frames.map((f) => norm(f.gyr));
  out.push(Math.sqrt(mean(gmag.map((m) => m * m))), Math.max(...gmag));
  const axisEnergy = [0, 1, 2].map((a) => frames.reduce((s, f) => s + f.gyr[a] ** 2, 0));
  out.push(...axisEnergy.map((e) => Math.sqrt(e / frames.length)));

  // Degrees turned per axis: gyro x time between packets.
  const turn = [0, 0, 0];
  for (let i = 1; i < frames.length; i++) {
    const dt = Math.min((frames[i].t - frames[i - 1].t) / 1000, MAX_DT_S);
    for (let a = 0; a < 3; a++) turn[a] += frames[i].gyr[a] * dt;
  }
  out.push(...turn, Math.max(...turn.map(Math.abs)));

  // Direction changes on the busiest gyro axis (back-and-forth motions like Z).
  const axis = axisEnergy.indexOf(Math.max(...axisEnergy));
  const signs = frames
    .map((f) => f.gyr[axis])
    .filter((v) => Math.abs(v) >= REVERSAL_DEADBAND_DPS)
    .map(Math.sign);
  let reversals = 0;
  for (let i = 1; i < signs.length; i++) if (signs[i] !== signs[i - 1]) reversals++;

  out.push(std(frames.map((f) => norm(f.acc))), reversals);
  return Float32Array.from(out);
}

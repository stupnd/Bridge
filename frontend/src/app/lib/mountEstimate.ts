/**
 * How the motion sensor sat on the glove in each recording session, worked out from the
 * recordings themselves. The glove was remounted between sessions (the accelerometer's axes
 * change: see data_collected/README), so one fixed mounting replays some sessions wrong.
 *
 *  - Finger axis: most signs start with the fingers pointing up (palm-out letters, WHERE, YES…),
 *    so the average "up" from the accelerometer at their start is the fingers' direction.
 *  - Thumb side: G, H, PLEASE, SORRY and DRINK are held with the thumb side up, so their "up",
 *    squared off against the finger axis, is the thumb side.
 * A session missing either uses the average of the sessions that have it (or the default).
 */
import { Vector3 } from "three";
import type { CollectSample } from "./collectData";
import { DEFAULT_MOUNT, type Mount } from "./handPose";

const FINGERS_UP = new Set([..."ABDEFIKLMNRSTUVWXYJZ", "WHERE", "YES", "NO", "BATHROOM", "I LOVE YOU"]);
const THUMB_UP = new Set(["G", "H", "PLEASE", "SORRY", "DRINK"]);
/** A session's thumb side this far (degrees) from the others' is a different way of signing, not a remount. */
const MAX_RADIAL_DISAGREEMENT_DEG = 60;
/** A thumb-up take whose "up" is this close to the finger direction (sin of the angle) is skipped. */
const MIN_THUMB_SIGNAL = 0.35;

/** "Up" in sensor axes at the start of a recording (its first few frames with motion data). */
function startUp(s: CollectSample): Vector3 | null {
  const frames = s.frames.filter((f) => f.imu && (f.imu[0] || f.imu[1] || f.imu[2])).slice(0, 8);
  if (!frames.length) return null;
  const v = new Vector3();
  for (const f of frames) v.add(new Vector3(f.imu[0], f.imu[1], f.imu[2]));
  return v.lengthSq() ? v.normalize() : null;
}

function mean(vs: Vector3[]): Vector3 | null {
  if (!vs.length) return null;
  const v = vs.reduce((a, b) => a.add(b), new Vector3());
  return v.lengthSq() ? v.normalize() : null;
}

const toTuple = (v: Vector3): [number, number, number] => [v.x, v.y, v.z];

/** Session id → its mounting. */
export function estimateMounts(samples: CollectSample[]): Map<string, Mount> {
  const bySession = new Map<string, { up: Vector3[]; thumb: Vector3[] }>();
  for (const s of samples) {
    const label = s.label.trim().toUpperCase();
    if (!FINGERS_UP.has(label) && !THUMB_UP.has(label)) continue;
    const up = startUp(s);
    if (!up) continue;
    const e = bySession.get(s.session_id) ?? { up: [], thumb: [] };
    (FINGERS_UP.has(label) ? e.up : e.thumb).push(up);
    bySession.set(s.session_id, e);
  }

  const fingers = new Map<string, Vector3>();
  for (const [id, e] of bySession) {
    const f = mean(e.up);
    if (f) fingers.set(id, f);
  }
  const radials = new Map<string, Vector3>();
  for (const [id, e] of bySession) {
    const f = fingers.get(id);
    if (!f || !e.thumb.length) continue;
    // A take held nearly fingers-up says almost nothing about the thumb side: weigh each take by
    // how much of its "up" is left once the finger direction is taken out (no normalizing first).
    const rest = e.thumb.map((t) => t.clone().addScaledVector(f, -t.dot(f))).filter((v) => v.length() > MIN_THUMB_SIGNAL);
    const r = mean(rest);
    if (r) radials.set(id, r);
  }

  // The usual thumb side, from the sessions that agree with each other.
  const all = mean([...radials.values()].map((r) => r.clone())) ?? new Vector3(...DEFAULT_MOUNT.radial).normalize();
  const cos = Math.cos((MAX_RADIAL_DISAGREEMENT_DEG * Math.PI) / 180);
  const usual = mean([...radials.values()].filter((r) => r.dot(all) > cos).map((r) => r.clone())) ?? all;

  const out = new Map<string, Mount>();
  const ids = new Set([...samples.map((s) => s.session_id)]);
  for (const id of ids) {
    const f = fingers.get(id) ?? new Vector3(...DEFAULT_MOUNT.finger).normalize();
    let r = radials.get(id);
    if (!r || r.dot(usual) < cos) r = usual;
    out.set(id, { finger: toTuple(f), radial: toTuple(r) });
  }
  return out;
}

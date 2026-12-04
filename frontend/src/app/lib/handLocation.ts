/**
 * Where the hand is (head, mouth, chest…), from how it's turned.
 *
 * The glove's motion sensor measures how the hand is turned and short movements, not where
 * it is: there's nothing on the body to measure against, and integrating acceleration drifts
 * off within a second. But people hold their hand differently at each spot (fingers up and
 * palm in by the forehead, across the body on the chest, hanging down at the side), so the
 * location calibration records how *this* wearer holds it at each spot, and the 3D hand goes
 * to the spot whose recorded turn is closest to the hand's turn now (blended, so it glides).
 *
 * Its limit: a spot the wearer holds the same way as another can't be told apart.
 */
import { Quaternion, Vector3 } from "three";
import { LOCATIONS, type SignLocation } from "./signPoses";

export type LocationAnchor = { location: SignLocation; q: [number, number, number, number] };

/** The spots the calibration asks for, in order. The first also sets "facing the screen". */
export const LOCATION_STEPS: { location: SignLocation; title: string; detail: string }[] = [
  { location: "neutral", title: "In front of you", detail: "Hand up at shoulder height, palm facing the screen." },
  { location: "mouth", title: "At your mouth", detail: "Fingertips touching your chin or lips." },
  { location: "forehead", title: "At your forehead", detail: "Hand beside your forehead, like a salute." },
  { location: "chest", title: "On your chest", detail: "Hand flat on your chest." },
  { location: "rest", title: "Down at your side", detail: "Arm relaxed, hand hanging by your leg." },
];

/** How far (degrees) a turn can be from a spot's and still pull the hand there strongly. */
const SPREAD_DEG = 22;

const KEY = (hand: "L" | "R") => `bridge-location-calibration-${hand}`;
export const LOCATIONS_CHANGED = "bridge-location-calibration-changed";

export function loadAnchors(hand: "L" | "R"): LocationAnchor[] | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY(hand)) ?? "null");
    return Array.isArray(a) && a.length ? a : null;
  } catch {
    return null;
  }
}

export function saveAnchors(hand: "L" | "R", anchors: LocationAnchor[] | null) {
  try {
    if (anchors?.length) localStorage.setItem(KEY(hand), JSON.stringify(anchors));
    else localStorage.removeItem(KEY(hand));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(LOCATIONS_CHANGED));
}

/** Average of several rotations (they're close together, so a sign-aligned mean is enough). */
export function meanRotation(qs: Quaternion[]): Quaternion {
  const out = new Quaternion(0, 0, 0, 0);
  const ref = qs[0];
  for (const q of qs) {
    const s = q.dot(ref) < 0 ? -1 : 1;
    out.set(out.x + s * q.x, out.y + s * q.y, out.z + s * q.z, out.w + s * q.w);
  }
  return out.normalize();
}

const _q = new Quaternion();
const _p = new Vector3();

/**
 * Where the wrist goes (scene units, mirrored for `side`) for the hand's model rotation now:
 * each calibrated spot pulls by how close its recorded turn is. Null without a calibration.
 */
export function anchorFor(rotation: Quaternion, anchors: LocationAnchor[], side: 1 | -1, out: Vector3): Vector3 | null {
  if (!anchors.length) return null;
  const k = 1 / (SPREAD_DEG * (Math.PI / 180)) ** 2;
  let total = 0;
  out.set(0, 0, 0);
  for (const a of anchors) {
    _q.fromArray(a.q);
    const angle = 2 * Math.acos(Math.min(1, Math.abs(_q.dot(rotation))));
    const w = Math.exp(-angle * angle * k);
    const l = LOCATIONS[a.location];
    out.add(_p.set(side * l.x, l.y, l.z).multiplyScalar(w));
    total += w;
  }
  // Turned unlike any spot: stay in front, at shoulder height.
  const floor = 0.02;
  const n = LOCATIONS.neutral;
  out.add(_p.set(side * n.x, n.y, n.z).multiplyScalar(floor));
  return out.divideScalar(total + floor);
}

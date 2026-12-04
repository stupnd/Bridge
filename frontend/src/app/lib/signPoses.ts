/**
 * Where each sign is made and how the hand starts, from how ASL signs are formed. The glove
 * measures rotation and short movements but not where the hand is relative to the body, so
 * a replayed recording is placed here and its first frame is taken to be this pose. The
 * recording's own data then drives everything that follows (the J twist, the Z zigzag,
 * the circle of SORRY or PLEASE).
 *
 * Sources: Lifeprint (ASL University), Signing Savvy, Ava's ASL dictionary, ASL Signbank.
 *  - Fingerspelled letters: dominant hand at shoulder height, palm toward the viewer.
 *    J is the I handshape (pinky up) tracing a J with a twist of the wrist or forearm;
 *    Z is the index finger drawing a Z in the air.
 *  - SORRY: A handshape (fist, thumb at the side), palm toward the chest, circling on it.
 *  - PLEASE: flat hand, palm on the chest, circling.
 *  - EAT: flat-O, fingertips tapping the mouth. DRINK: C hand tipped toward the mouth.
 *  - UNDERSTAND: S hand by the forehead, index flicks up.
 *  - BATHROOM: T handshape shaken at chest height. WHERE: index up, wagging side to side.
 *  - NEED: X handshape (hooked index) bending down. YES: S hand nodding at the wrist.
 *  - NO: index and middle snapping onto the thumb. I LOVE YOU: thumb, index and pinky up.
 *
 * Model space: the hand as seen in a mirror (palm toward the viewer = the wearer's palm facing
 * forward, away from them). Positions are the wrist, in scene units (~9 cm), for a right hand;
 * a left hand mirrors X.
 */
import { Matrix4, Quaternion, Vector3 } from "three";

export type SignLocation = "neutral" | "chest" | "mouth" | "forehead" | "rest";

export type SignPose = {
  location: SignLocation;
  /** The hand's starting rotation in model space (identity = fingers up, palm toward the viewer). */
  rotation: Quaternion;
};

/** Wrist position for each location (right hand). */
export const LOCATIONS: Record<SignLocation, Vector3> = {
  // Shoulder height, out to the signing side: fingerspelling and most one-hand signs.
  neutral: new Vector3(1.15, -1.0, 2.4),
  // On the chest: the hand rises from the wrist, so the palm sits over the heart.
  chest: new Vector3(0.35, -2.25, 1.7),
  // Fingertips at the lips.
  mouth: new Vector3(0.3, 0.75, 1.95),
  // Beside the forehead.
  forehead: new Vector3(0.95, 1.6, 1.6),
  // Hanging relaxed, low.
  rest: new Vector3(1.7, -3.3, 1.5),
};

/** Which way the fingers point, as the signer sees it (model space: +X the hand's outer side). */
export const FINGER_DIRECTIONS = {
  up: { label: "Up", v: [0, 1, 0] },
  down: { label: "Down", v: [0, -1, 0] },
  across: { label: "Across the body", v: [-1, 0, 0] },
  out: { label: "Out to the side", v: [1, 0, 0] },
  forward: { label: "Forward, away from you", v: [0, 0.3, 1] },
  back: { label: "Back, toward you", v: [0, 0.5, -1] },
} as const;

/** Which way the palm faces. */
export const PALM_DIRECTIONS = {
  out: { label: "Forward, away from you", v: [0, 0, 1] },
  in: { label: "Toward you", v: [0, 0, -1] },
  side: { label: "Toward the other hand", v: [-1, 0, 0] },
  away: { label: "Out to the side", v: [1, 0, 0] },
  down: { label: "Down", v: [0, -1, 0] },
  up: { label: "Up", v: [0, 1, 0] },
} as const;

export const LOCATION_LABELS: Record<SignLocation, string> = {
  neutral: "In front, at shoulder height",
  chest: "On the chest",
  mouth: "At the mouth",
  forehead: "At the forehead",
  rest: "Down at the side",
};

export type FingerDirection = keyof typeof FINGER_DIRECTIONS;
export type PalmDirection = keyof typeof PALM_DIRECTIONS;

/** How a sign is made, in words: what the editor in Replay shows and saves. */
export type SignDescription = {
  location: SignLocation;
  fingers: FingerDirection;
  palm: PalmDirection;
  /** The movement, for people reading it (the recording itself drives the motion). */
  movement: string;
};

/**
 * A rotation from where the fingers point and which way the palm faces, in model space (a right
 * hand seen in a mirror: +X the viewer's right, +Y up, +Z toward the viewer).
 */
function aim(fingers: readonly number[], palm: readonly number[]): Quaternion {
  const y = new Vector3(fingers[0], fingers[1], fingers[2]).normalize();
  const z = new Vector3(palm[0], palm[1], palm[2]);
  z.addScaledVector(y, -z.dot(y));
  // A palm facing the same way the fingers point isn't a hand pose: pick the nearest that is.
  if (z.lengthSq() < 1e-3) z.set(0, 0, 1).addScaledVector(y, -y.z);
  if (z.lengthSq() < 1e-3) z.set(0, -1, 0).addScaledVector(y, y.y);
  z.normalize();
  const x = new Vector3().crossVectors(y, z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

const d = (location: SignLocation, fingers: FingerDirection, palm: PalmDirection, movement = ""): SignDescription => ({
  location,
  fingers,
  palm,
  movement,
});

const DEFAULTS: Record<string, SignDescription> = {
  SORRY: d("chest", "up", "in", "A hand (fist, thumb at the side) circles on the chest."),
  PLEASE: d("chest", "across", "in", "Flat hand circles on the chest."),
  EAT: d("mouth", "up", "in", "Flat-O fingertips tap the lips."),
  DRINK: d("mouth", "up", "side", "C hand tips toward the mouth, like a cup."),
  UNDERSTAND: d("forehead", "up", "in", "S hand by the forehead; the index flicks up."),
  BATHROOM: d("neutral", "up", "out", "T hand shakes side to side."),
  WHERE: d("neutral", "up", "out", "Index up, wags side to side."),
  NEED: d("neutral", "forward", "down", "X hand (hooked index) bends down."),
  YES: d("neutral", "up", "out", "S hand nods at the wrist."),
  NO: d("neutral", "forward", "down", "Index and middle snap onto the thumb."),
  "I LOVE YOU": d("neutral", "up", "out", "Thumb, index and pinky up, held."),
  "HAND STILL": d("rest", "down", "side", "Relaxed, not signing."),
  REST: d("rest", "down", "side", "Relaxed, not signing."),
  G: d("neutral", "across", "in"),
  H: d("neutral", "across", "in"),
  P: d("neutral", "forward", "down"),
  Q: d("neutral", "down", "in"),
  C: d("neutral", "up", "side"),
  O: d("neutral", "up", "side"),
  J: d("neutral", "up", "out", "Pinky up, traces a J while the wrist twists inward."),
  // Signs for sentences (I am happy, I want food, go home…). FOOD is the same sign as EAT.
  ME: d("chest", "back", "side", "Index finger points to or taps your own chest."),
  YOU: d("neutral", "forward", "down", "Index finger points at the other person."),
  HAPPY: d("chest", "across", "in", "Flat hand brushes up the chest twice, palm in (PLEASE circles instead)."),
  WANT: d("neutral", "forward", "up", "Claw hand, palm up, pulls back toward you."),
  GO: d("neutral", "up", "out", "Index finger arcs forward, ending pointed away from you."),
  HOME: d("mouth", "up", "in", "Flat-O touches the corner of the mouth, then the cheek (EAT stays at the lips)."),
  HELLO: d("forehead", "up", "out", "Flat hand salutes out from the forehead."),
  "THANK YOU": d("mouth", "up", "in", "Flat hand starts at the chin and moves forward and down."),
  Z: d("neutral", "up", "out", "Index draws a Z in the air."),
};
const LETTER = d("neutral", "up", "out");

// ── Corrections made in the Replay editor, saved in this browser ──

const EDITS_KEY = "bridge-sign-pose-edits";
export const SIGN_POSES_CHANGED = "bridge-sign-poses-changed";

function loadEdits(): Record<string, SignDescription> {
  try {
    return JSON.parse(localStorage.getItem(EDITS_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
let edits = loadEdits();

const key = (label: string | null | undefined) => (label ?? "").trim().toUpperCase();

/** The built-in description of a sign (what "Reset" goes back to). */
export function defaultSignDescription(label: string | null | undefined): SignDescription {
  return DEFAULTS[key(label)] ?? LETTER;
}

/** How a sign is made: the saved correction if there is one, otherwise the built-in description. */
export function signDescription(label: string | null | undefined): SignDescription {
  return edits[key(label)] ?? defaultSignDescription(label);
}

export function isSignEdited(label: string | null | undefined) {
  return key(label) in edits;
}

/** Saves a correction for a sign (null goes back to the built-in one) and tells every 3D hand. */
export function saveSignDescription(label: string, description: SignDescription | null) {
  const k = key(label);
  if (description) edits = { ...edits, [k]: description };
  else {
    edits = { ...edits };
    delete edits[k];
  }
  try {
    localStorage.setItem(EDITS_KEY, JSON.stringify(edits));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(SIGN_POSES_CHANGED));
}

const poseCache = new Map<string, SignPose>();

/** The starting pose for a sign; fingerspelled letters and anything unknown start palm-out at shoulder height. */
export function signPose(label: string | null | undefined): SignPose {
  const { location, fingers, palm } = signDescription(label);
  const id = `${location}|${fingers}|${palm}`;
  let pose = poseCache.get(id);
  if (!pose) {
    pose = { location, rotation: aim(FINGER_DIRECTIONS[fingers].v, PALM_DIRECTIONS[palm].v) };
    poseCache.set(id, pose);
  }
  return pose;
}

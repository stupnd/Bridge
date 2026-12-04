/**
 * Sign animations made by hand in the Replay page's animator: a few key poses of the virtual
 * hand (finger curls, where the hand is, how it's turned), played with smooth in-betweens.
 * They show what a sign is supposed to look like, next to what the glove recorded.
 *
 * Saved per sign in this browser; DRINK and EAT come with a starting version.
 */
import { Euler, Quaternion, Vector3 } from "three";
import { signPose } from "./signPoses";

export type Keyframe = {
  /** When this pose is reached, ms from the start. */
  t: number;
  /** Thumb, index, middle, ring, pinky: 0 straight … 1 fully bent. */
  bends: [number, number, number, number, number];
  /** Movement from where the sign is made, cm: out to the side (+) / across (−), up, forward (away from the signer). */
  move: [number, number, number];
  /** Degrees: tilt (fingers forward +), turn (palm toward the outside +), twist (about the fingers). */
  tilt: number;
  turn: number;
  twist: number;
};

export type SignScript = { keyframes: Keyframe[] };

/** What the 3D hand shows for one moment of an animation (right-hand model space). */
export type ScriptPose = { bends: number[]; rotation: Quaternion; offset: Vector3 };

const k = (t: number, bends: Keyframe["bends"], move: Keyframe["move"], tilt = 0, turn = 0, twist = 0): Keyframe => ({
  t,
  bends,
  move,
  tilt,
  turn,
  twist,
});

// A C hand (a bottle in a loose grip) and a flat O (fingertips together).
const C_HAND: Keyframe["bends"] = [0.3, 0.45, 0.45, 0.45, 0.45];
const FLAT_O: Keyframe["bends"] = [0.5, 0.62, 0.62, 0.62, 0.62];

const DEFAULTS: Record<string, SignScript> = {
  // Holding a bottle in front of the chin, then tipping it up to the mouth, and back.
  DRINK: {
    keyframes: [
      k(0, C_HAND, [0, -14, 12]),
      k(650, C_HAND, [0, -7, 9], -50),
      k(1200, C_HAND, [0, -7, 9], -50),
      k(1800, C_HAND, [0, -14, 12]),
    ],
  },
  // Fingertips together, tipped back to the lips, tapping them twice.
  EAT: {
    keyframes: [
      k(0, FLAT_O, [0, -2, 9], -35),
      k(320, FLAT_O, [0, -2, 3], -35),
      k(640, FLAT_O, [0, -2, 9], -35),
      k(960, FLAT_O, [0, -2, 3], -35),
      k(1300, FLAT_O, [0, -2, 9], -35),
    ],
  },
};

const KEY = "bridge-sign-scripts";
export const SIGN_SCRIPTS_CHANGED = "bridge-sign-scripts-changed";

function loadAll(): Record<string, SignScript> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
let saved = loadAll();
const norm = (label: string) => label.trim().toUpperCase();

export function signScript(label: string): SignScript | null {
  return saved[norm(label)] ?? DEFAULTS[norm(label)] ?? null;
}
export function hasDefaultScript(label: string) {
  return norm(label) in DEFAULTS;
}
export function isScriptEdited(label: string) {
  return norm(label) in saved;
}

/** Saves a sign's animation; null removes the saved one (back to the default, if it has one). */
export function saveSignScript(label: string, script: SignScript | null) {
  saved = { ...saved };
  if (script) saved[norm(label)] = { keyframes: [...script.keyframes].sort((a, b) => a.t - b.t) };
  else delete saved[norm(label)];
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(SIGN_SCRIPTS_CHANGED));
}

/** A neutral first pose for a new animation: relaxed fingers, at the sign's location. */
export function blankKeyframe(t = 0): Keyframe {
  return k(t, [0.15, 0.1, 0.1, 0.15, 0.2], [0, 0, 0]);
}

export function scriptDuration(s: SignScript) {
  return s.keyframes.length ? s.keyframes[s.keyframes.length - 1].t : 0;
}

const smooth = (u: number) => u * u * (3 - 2 * u);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** The pose at `t` ms, eased between the keyframes either side. */
export function sampleScript(s: SignScript, t: number): Keyframe | null {
  const ks = s.keyframes;
  if (!ks.length) return null;
  if (t <= ks[0].t) return ks[0];
  for (let i = 1; i < ks.length; i++) {
    const a = ks[i - 1];
    const b = ks[i];
    if (t > b.t) continue;
    const u = smooth(b.t > a.t ? (t - a.t) / (b.t - a.t) : 1);
    return {
      t,
      bends: a.bends.map((x, j) => lerp(x, b.bends[j], u)) as Keyframe["bends"],
      move: a.move.map((x, j) => lerp(x, b.move[j], u)) as Keyframe["move"],
      tilt: lerp(a.tilt, b.tilt, u),
      turn: lerp(a.turn, b.turn, u),
      twist: lerp(a.twist, b.twist, u),
    };
  }
  return ks[ks.length - 1];
}

const DEG = Math.PI / 180;
const _world = new Quaternion();
const _twist = new Quaternion();
const _euler = new Euler();
const Y = new Vector3(0, 1, 0);

/** A keyframe as the 3D hand's targets, starting from the sign's own pose (right hand). */
export function keyframeToPose(label: string, f: Keyframe, out: ScriptPose): ScriptPose {
  out.bends = [...f.bends];
  // Tilt and turn as seen by the viewer; twist about the hand's own finger axis.
  _world.setFromEuler(_euler.set(f.tilt * DEG, f.turn * DEG, 0, "YXZ"));
  _twist.setFromAxisAngle(Y, f.twist * DEG);
  out.rotation.copy(_world).multiply(signPose(label).rotation).multiply(_twist);
  out.offset.set(f.move[0] / 100, f.move[1] / 100, f.move[2] / 100);
  return out;
}

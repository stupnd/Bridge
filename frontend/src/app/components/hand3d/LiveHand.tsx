/**
 * The live 3D hand: subscribes to the glove's packets and drives HandModel from them.
 * Finger curls come from the flex sensors through the glove's calibration; the hand's
 * rotation and movement come from the 9-axis sensor (see lib/handPose.ts). With no glove,
 * the hand idles in a relaxed pose so the view never looks broken.
 *
 * Two views: "body" puts the hand on a simple figure, in front of the chest, so movements
 * like the circle for SORRY or PLEASE read; "hand" is a close-up for fingerspelling.
 *
 * Loaded lazily (three.js is large), so only pages that show the hand pay for it.
 */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useReducer, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useSensor } from "../../context/SensorContext";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { bendsFromRaw, DEFAULT_MOUNT, HandOrientation, loadMount, type Mount } from "../../lib/handPose";
import HandModel, { type HandTargets } from "./HandModel";
import type { Hand } from "../../lib/hands";
import { useTheme } from "../../lib/theme";
import type { ScriptPose } from "../../lib/signScripts";
import { anchorFor, loadAnchors, LOCATIONS_CHANGED, type LocationAnchor } from "../../lib/handLocation";
import { LOCATIONS, SIGN_POSES_CHANGED, signPose, type SignPose } from "../../lib/signPoses";

/** How long after the motion sensor comes up to take the first neutral pose automatically. */
const AUTO_NEUTRAL_MS = 800;
const RELAXED = [0.18, 0.12, 0.16, 0.22, 0.28];
/** Scene units per metre of hand movement (the hand model is about 2.1 units, a real hand ~19 cm). */
const UNITS_PER_M = 11;
/** How fast the wrist glides to where it should be (per second). Slower = steadier. */
const OFFSET_RATE = 6;
/**
 * Per packet, how far the rotation used to pick a body location moves toward the live one.
 * At 50 Hz, 0.06 settles in about a second: a hand passing by a spot doesn't drag the arm
 * there, and sensor noise doesn't make the wrist hop between spots.
 */
const LOCATION_SMOOTHING = 0.06;
/** How fast the elbow follows (per second), so the arm swings instead of snapping. */
const ELBOW_RATE = 7;

export type HandView = "body" | "hand";

export type LiveHandHandle = {
  /** Treat the hand's current pose as "held up, palm toward the screen". */
  resetPosition: () => void;
  /** The hand's rotation right now (model space), for the location calibration. */
  currentRotation: () => THREE.Quaternion;
};

type Targets = HandTargets & {
  offset: THREE.Vector3;
  /** Where the location calibration puts the wrist (scene units), when `anchored`. */
  anchor: THREE.Vector3;
  anchored: boolean;
};

// ── Body view layout (scene units, ~9 cm each). The figure faces the viewer. ──
const SHOULDER_Y = 0.45;
const SHOULDER_X = 2.0;
const SHOULDER_Z = -0.1;
/** Arm segments (fixed, like a real arm: the hand can't reach further than they allow). */
const UPPER_ARM_LEN = 2.35;
const FOREARM_LEN = 2.3;
const MAX_REACH = UPPER_ARM_LEN + FOREARM_LEN - 0.08;
// The torso (a tapered elliptic cylinder, as drawn in Body).
const TORSO = { y: -2.6, height: 5.6, top: 2.15, bottom: 1.75, z: -0.2, depth: 0.55 };
/** How far outside the torso the elbow and wrist stay (about the arm's thickness). */
const ELBOW_CLEARANCE = 0.45;
const WRIST_CLEARANCE = 0.6;
const SKIN = "#efe8de";
const SHIRT = "#2a2933";
/** On the dark background the shirt is lifted so the arm stays visible. */
const SHIRT_DARK = "#55525f";
const Y_AXIS = new THREE.Vector3(0, 1, 0);

const CAMERAS: Record<HandView, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  hand: { pos: new THREE.Vector3(0, 0.75, 5.1), look: new THREE.Vector3(0, 0.62, 0) },
  body: { pos: new THREE.Vector3(0, 0.2, 13.5), look: new THREE.Vector3(0, -0.35, 0) },
};
const FOV = 34;
/**
 * What each view must fit, whatever the panel's shape: half its width and height (scene units)
 * around the point the camera looks at. Hand: the hand turned any way about its palm. Body: head
 * to waist, with room for the signing arm's elbow out to the side.
 */
const FRAME: Record<HandView, { halfW: number; halfH: number }> = {
  hand: { halfW: 1.35, halfH: 1.45 },
  body: { halfW: 4.2, halfH: 4.2 },
};
/**
 * Which way the camera looks from. The close-up is from a little above and to the side, so a
 * hand that points at the screen (or lies flat) still shows its shape instead of a stub.
 */
const VIEW_DIRECTION: Record<HandView, THREE.Vector3> = {
  hand: new THREE.Vector3(0.28, 0.32, 1).normalize(),
  body: new THREE.Vector3(0, 0.04, 1).normalize(),
};
/** Where the body view looks (the hand view follows the palm instead). */
const BODY_LOOK = new THREE.Vector3(0, -0.3, 0);
/** Between the palm and the fingertips, in the wrist's frame: what the hand view keeps in the middle (a little high, so the panel's buttons don't cover the hand). */
const PALM_CENTRE = new THREE.Vector3(0, 1.05, 0);
/** How fast the hand view follows the palm (per second): slow enough not to shake with it. */
const FOLLOW_RATE = 3;

/** Camera distance so a box of half-size (halfW, halfH) fits in view at this aspect ratio. */
function fitDistance(view: HandView, aspect: number) {
  const { halfW, halfH } = FRAME[view];
  const t = Math.tan((FOV / 2) * (Math.PI / 180));
  return Math.max(halfH / t, halfW / (t * Math.max(aspect, 0.2))) * 1.06;
}

/** Idle motion while no glove is connected: a slow breathing sway and a gentle finger wave. */
function Idle({ active, targets, script }: { active: boolean; targets: Targets; script?: MutableRefObject<ScriptPose | null> }) {
  const euler = useRef(new THREE.Euler());
  useFrame(({ clock }) => {
    if (!active || script?.current) return;
    const t = clock.elapsedTime;
    euler.current.set(Math.sin(t * 0.6) * 0.06, Math.sin(t * 0.4) * 0.22, Math.sin(t * 0.5) * 0.05);
    targets.rotation.current.setFromEuler(euler.current);
    targets.bends.current = RELAXED.map((b, i) => b + 0.1 * Math.max(0, Math.sin(t * 1.1 - i * 0.55)));
    targets.offset.set(0, 0, 0);
    targets.anchored = false;
  });
  return null;
}

/**
 * The camera: drag to orbit around the hand, scroll or pinch to zoom, double-click to go back
 * to the preset view. Switching views glides to that view's preset.
 */
function CameraRig({ view, focus }: { view: HandView; focus: MutableRefObject<THREE.Vector3> }) {
  const { camera, gl, size } = useThree();
  const controls = useMemo(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.enablePan = false;
    c.rotateSpeed = 0.7;
    c.minDistance = 2.5;
    c.maxDistance = 30;
    return c;
  }, [camera, gl]);
  // Gliding to a preset until it gets there or the user grabs the view.
  const gliding = useRef(true);
  const goalPos = useRef(new THREE.Vector3());
  const goalLook = useRef(new THREE.Vector3());
  const step = useRef(new THREE.Vector3());

  // A new view, or a resized panel, glides to a fresh framing.
  useEffect(() => {
    gliding.current = true;
  }, [view, size.width, size.height]);

  useEffect(() => {
    const grab = () => {
      gliding.current = false;
    };
    const home = () => {
      gliding.current = true;
    };
    controls.addEventListener("start", grab);
    gl.domElement.addEventListener("dblclick", home);
    controls.target.copy(view === "hand" ? focus.current : BODY_LOOK);
    return () => {
      controls.removeEventListener("start", grab);
      gl.domElement.removeEventListener("dblclick", home);
      controls.dispose();
    };
    // Only on mount: later view changes glide instead of jumping.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, gl]);

  useFrame((_, dt) => {
    const look = view === "hand" ? focus.current : BODY_LOOK;
    const k = 1 - Math.exp(-6 * Math.min(dt, 0.1));
    if (gliding.current) {
      const aspect = size.width / Math.max(1, size.height);
      goalLook.current.copy(look);
      goalPos.current.copy(VIEW_DIRECTION[view]).multiplyScalar(fitDistance(view, aspect)).add(look);
      camera.position.lerp(goalPos.current, k);
      controls.target.lerp(goalLook.current, k);
      if (camera.position.distanceTo(goalPos.current) < 0.01 && controls.target.distanceTo(goalLook.current) < 0.01) gliding.current = false;
    } else if (view === "hand") {
      // The user has turned the view: keep their angle and zoom, but keep the palm in the middle.
      step.current.subVectors(look, controls.target).multiplyScalar(k);
      controls.target.add(step.current);
      camera.position.add(step.current);
    }
    controls.update();
  });
  return null;
}

/** Drives the hand from an animation made in the animator, instead of the glove (mirrored for a left hand). */
function ScriptDriver({ script, targets, hand }: { script: MutableRefObject<ScriptPose | null>; targets: Targets; hand: Hand }) {
  useFrame(() => {
    const p = script.current;
    if (!p) return;
    targets.bends.current = p.bends;
    const r = p.rotation;
    if (hand === "R") targets.rotation.current.copy(r);
    else targets.rotation.current.set(r.x, -r.y, -r.z, r.w);
    targets.offset.set(hand === "R" ? p.offset.x : -p.offset.x, p.offset.y, p.offset.z);
  });
  return null;
}

/** Stretches a unit-length capsule from `a` to `b`. */
function placeLimb(mesh: THREE.Mesh | null, a: THREE.Vector3, b: THREE.Vector3, tmp: THREE.Vector3) {
  if (!mesh) return;
  tmp.subVectors(b, a);
  const len = tmp.length();
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(Y_AXIS, tmp.normalize());
  mesh.scale.set(1, Math.max(len, 0.01), 1);
}

/** Moves a point out of the torso, to `clearance` from its surface, if it's inside. */
function outOfTorso(p: THREE.Vector3, clearance: number) {
  const top = TORSO.y + TORSO.height / 2;
  const bottom = TORSO.y - TORSO.height / 2;
  if (p.y > top + clearance || p.y < bottom) return p;
  const t = Math.min(1, Math.max(0, (p.y - bottom) / TORSO.height));
  const r = TORSO.bottom + (TORSO.top - TORSO.bottom) * t;
  const rx = r + clearance;
  const rz = r * TORSO.depth + clearance;
  const dz = p.z - TORSO.z;
  const e = (p.x / rx) ** 2 + (dz / rz) ** 2;
  if (e >= 1) return p;
  if (e < 1e-6) {
    p.z = TORSO.z + rz; // dead centre: out the front
    return p;
  }
  const k = 1 / Math.sqrt(e);
  p.x *= k;
  p.z = TORSO.z + dz * k;
  return p;
}

const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _base = new THREE.Vector3();
const _relaxed = new THREE.Vector3();
const _check = new THREE.Vector3();

/**
 * Where the elbow goes, with both arm segments at their real length (two-bone IK). Of the
 * circle of elbows that reach the wrist, it takes the one where the forearm best lines up
 * with the hand (`handDown`, the direction from the fingers to the wrist), the way a real wrist
 * only bends so far, nudged toward a relaxed "down and out" elbow and kept out of the torso.
 */
function elbowFor(shoulder: THREE.Vector3, wrist: THREE.Vector3, handDown: THREE.Vector3, side: 1 | -1, out: THREE.Vector3) {
  const dir = _dir.subVectors(wrist, shoulder);
  const d = Math.min(Math.max(dir.length(), 0.3), UPPER_ARM_LEN + FOREARM_LEN - 1e-3);
  dir.normalize();
  // Distance along shoulder→wrist to the elbow's circle, and that circle's radius.
  const a = (UPPER_ARM_LEN * UPPER_ARM_LEN - FOREARM_LEN * FOREARM_LEN + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, UPPER_ARM_LEN * UPPER_ARM_LEN - a * a));
  const place = (pole: THREE.Vector3) => {
    pole.addScaledVector(dir, -pole.dot(dir));
    if (pole.lengthSq() < 1e-4) pole.set(side, -0.5, 0).addScaledVector(dir, -(side * dir.x - 0.5 * dir.y));
    return out.copy(pole.normalize()).multiplyScalar(h).addScaledVector(dir, a).add(shoulder);
  };
  // Where the elbow would be if the forearm ran straight on from the hand…
  _pole.copy(wrist).addScaledVector(handDown, FOREARM_LEN).sub(shoulder).multiplyScalar(0.35);
  // …blended with a relaxed elbow: down, a little out to the side and back. The relaxed elbow
  // counts for more, so twisting the hand doesn't swing the whole arm around.
  _pole.add(_relaxed.set(side * 0.6, -1, 0.1).multiplyScalar(0.65 * UPPER_ARM_LEN));
  _base.copy(_pole);
  // If that elbow would be inside the body, turn it forward and out a little at a time until
  // it clears, instead of jumping to a far-off fallback (which made the arm flip back and forth).
  for (let k = 0; k <= 8; k++) {
    _pole.copy(_base).add(_relaxed.set(side * 0.5, 0, 1).multiplyScalar(k * 0.35 * UPPER_ARM_LEN));
    place(_pole);
    if (outOfTorso(_check.copy(out), ELBOW_CLEARANCE).distanceToSquared(out) < 1e-6) return out;
  }
  return outOfTorso(out, ELBOW_CLEARANCE);
}

/** Keeps a wrist position within the arm's reach and outside the body. */
function reachable(p: THREE.Vector3, side: 1 | -1, tmp: THREE.Vector3) {
  tmp.set(side * SHOULDER_X, SHOULDER_Y, SHOULDER_Z);
  const off = p.sub(tmp);
  if (off.length() > MAX_REACH) off.setLength(MAX_REACH);
  return outOfTorso(off.add(tmp), WRIST_CLEARANCE);
}

/** The figure: torso, head, the resting arm, and the signing arm (which follows the hand). */
function Body({ side, wrist, pivot }: {
  side: 1 | -1;
  wrist: MutableRefObject<THREE.Group | null>;
  pivot: MutableRefObject<THREE.Group | null>;
}) {
  const skin = useMemo(() => new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.65 }), []);
  const shirt = useMemo(() => new THREE.MeshStandardMaterial({ color: SHIRT, roughness: 0.7 }), []);
  const { dark } = useTheme();
  useEffect(() => {
    shirt.color.set(dark ? SHIRT_DARK : SHIRT);
  }, [dark, shirt]);
  // Unit-length cylinders with round ends, scaled along Y to the limb's length.
  const upperGeo = useMemo(() => new THREE.CylinderGeometry(0.42, 0.4, 1, 16), []);
  const foreGeo = useMemo(() => new THREE.CylinderGeometry(0.36, 0.42, 1, 16), []);
  const upper = useRef<THREE.Mesh>(null);
  const fore = useRef<THREE.Mesh>(null);
  const elbow = useRef<THREE.Mesh>(null);
  const v = useMemo(
    () => ({
      w: new THREE.Vector3(), e: new THREE.Vector3(), goal: new THREE.Vector3(), s: new THREE.Vector3(),
      t: new THREE.Vector3(), q: new THREE.Quaternion(), first: true,
    }),
    [],
  );

  useFrame((_, dt) => {
    if (!wrist.current || !pivot.current) return;
    wrist.current.getWorldPosition(v.w);
    v.s.set(side * SHOULDER_X, SHOULDER_Y, SHOULDER_Z);
    pivot.current.getWorldQuaternion(v.q);
    v.t.set(0, -1, 0).applyQuaternion(v.q);
    elbowFor(v.s, v.w, v.t, side, v.goal);
    // Glide the elbow, then put it back at the upper arm's length so the arm never stretches.
    if (v.first) v.e.copy(v.goal);
    else v.e.lerp(v.goal, 1 - Math.exp(-ELBOW_RATE * Math.min(dt, 0.1)));
    v.first = false;
    v.e.sub(v.s).setLength(UPPER_ARM_LEN).add(v.s);
    placeLimb(fore.current, v.e, v.w, v.t);
    placeLimb(upper.current, v.s, v.e, v.t);
    elbow.current?.position.copy(v.e);
  });

  return (
    <group>
      {/* Torso and shoulders */}
      <mesh material={shirt} position={[0, -2.6, -0.2]} scale={[1, 1, 0.55]}>
        <cylinderGeometry args={[2.15, 1.75, 5.6, 32]} />
      </mesh>
      <mesh material={shirt} position={[0, SHOULDER_Y - 0.1, -0.15]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.8]}>
        <capsuleGeometry args={[0.55, 3.1, 8, 20]} />
      </mesh>
      {/* Neck and head */}
      <mesh material={skin} position={[0, 1.15, -0.2]}>
        <cylinderGeometry args={[0.42, 0.5, 0.9, 20]} />
      </mesh>
      <mesh material={skin} position={[0, 2.55, -0.15]} scale={[0.86, 1.08, 0.92]}>
        <sphereGeometry args={[1.12, 32, 24]} />
      </mesh>
      {/* The resting arm, hanging at the side */}
      <mesh material={shirt} position={[-side * 2.4, -1.3, -0.25]} rotation={[0, 0, -side * 0.08]}>
        <capsuleGeometry args={[0.42, 2.9, 6, 16]} />
      </mesh>
      <mesh material={skin} position={[-side * 2.62, -4.05, -0.2]} rotation={[0, 0, -side * 0.05]}>
        <capsuleGeometry args={[0.34, 2.0, 6, 16]} />
      </mesh>
      {/* The signing arm: shoulder → elbow (sleeve), elbow → wrist (forearm) */}
      <mesh material={shirt} position={[side * SHOULDER_X, SHOULDER_Y, -0.1]}>
        <sphereGeometry args={[0.44, 20, 16]} />
      </mesh>
      <mesh ref={upper} geometry={upperGeo} material={shirt} />
      {/* Slightly wider than both arm segments, so it covers where they meet at any angle. */}
      <mesh ref={elbow} material={skin}>
        <sphereGeometry args={[0.45, 24, 18]} />
      </mesh>
      <mesh ref={fore} geometry={foreGeo} material={skin} />
    </group>
  );
}

/** Places the hand: at the origin in close-up, in front of the chest (plus its movement) on the body. */
function HandRig({ view, hand, targets, pose, focus }: {
  view: HandView;
  hand: Hand;
  targets: Targets;
  pose: SignPose;
  /** Written each frame: the palm's centre (smoothed), for the hand view's camera to follow. */
  focus: MutableRefObject<THREE.Vector3>;
}) {
  const palm = useRef(new THREE.Vector3());
  const firstFocus = useRef(true);
  const wrist = useRef<THREE.Group | null>(null);
  const pivot = useRef<THREE.Group | null>(null);
  const shown = useRef(new THREE.Vector3());
  const goal = useRef(new THREE.Vector3());
  const tmp = useRef(new THREE.Vector3());
  const first = useRef(true);
  const side: 1 | -1 = hand === "R" ? 1 : -1;

  useFrame((_, dt) => {
    if (!wrist.current) return;
    const rest = LOCATIONS[pose.location];
    if (view === "body") {
      if (targets.anchored) goal.current.copy(targets.anchor);
      else goal.current.set(side * rest.x, rest.y, rest.z);
      goal.current.addScaledVector(targets.offset, UNITS_PER_M);
      reachable(goal.current, side, tmp.current);
    } else goal.current.set(0, -0.1, 0);
    const k = first.current ? 1 : 1 - Math.exp(-OFFSET_RATE * Math.min(dt, 0.1));
    first.current = false;
    shown.current.lerp(goal.current, k);
    wrist.current.position.copy(shown.current);
    if (pivot.current) {
      pivot.current.updateWorldMatrix(true, false);
      pivot.current.localToWorld(palm.current.copy(PALM_CENTRE));
      if (firstFocus.current) focus.current.copy(palm.current);
      else focus.current.lerp(palm.current, 1 - Math.exp(-FOLLOW_RATE * Math.min(dt, 0.1)));
      firstFocus.current = false;
    }
  });

  return (
    <>
      {view === "body" && <Body side={side} wrist={wrist} pivot={pivot} />}
      <group ref={wrist}>
        <HandModel hand={hand} targets={targets} pivotRef={pivot} forearm={view === "hand"} />
      </group>
    </>
  );
}

type Props = {
  className?: string;
  /** Which hand to draw; the dominant hand's glove by default. */
  hand?: Hand;
  /** Change it to start the motion filter over (e.g. a new recording is replayed). */
  resetKey?: string | number;
  /** "body" (default): the hand on a figure, with its movement. "hand": a close-up. */
  view?: HandView;
  /** How the sensor sits on the glove; this glove's saved motion calibration, or the measured default. */
  mount?: Mount;
  /**
   * Replays: the sign being played, so the hand starts where and how that sign starts
   * (lib/signPoses.ts) and the recording's first moments are taken as that pose.
   */
  sign?: string;
  /** While it holds a pose, the hand shows that (the sign animator) instead of the glove. */
  script?: MutableRefObject<ScriptPose | null>;
};

const LiveHand = forwardRef<LiveHandHandle, Props>(function LiveHand({ className, hand, resetKey, view = "body", sign, mount, script }, ref) {
  const { subscribe, calibration, connected, imuLive, setup } = useSensor();
  const targets = useRef<Targets>({
    bends: { current: [...RELAXED] },
    rotation: { current: new THREE.Quaternion() },
    offset: new THREE.Vector3(),
    anchor: new THREE.Vector3(),
    anchored: false,
  }).current;
  const orientation = useRef(new HandOrientation());
  const focus = useRef(new THREE.Vector3(0, 0.7, 0));
  /** The rotation, heavily smoothed, used only to pick where on the body the hand is. */
  const locationRotation = useRef(new THREE.Quaternion());
  const calibrationRef = useRef(calibration);
  calibrationRef.current = calibration;
  const imuSince = useRef<number | null>(null);
  const drawn = hand ?? setup.dominant;
  // Redraw when a sign's description is corrected in the Replay editor.
  const [, poseEdited] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    window.addEventListener(SIGN_POSES_CHANGED, poseEdited);
    return () => window.removeEventListener(SIGN_POSES_CHANGED, poseEdited);
  }, []);
  const base = signPose(sign);
  // Poses are written for a right hand; a left hand's is its mirror image (flip X: keep the
  // rotation's X component, negate Y and Z).
  const pose = useMemo(() => {
    if (drawn === "R") return base;
    const r = base.rotation;
    return { ...base, rotation: new THREE.Quaternion(r.x, -r.y, -r.z, r.w) };
  }, [base, drawn]);
  const poseRef = useRef(pose);
  poseRef.current = pose;
  // A replay starts in its sign's pose, so take the neutral right away; live, give the wearer a moment.
  const autoNeutralMs = sign ? 60 : AUTO_NEUTRAL_MS;

  useImperativeHandle(
    ref,
    () => ({
      resetPosition: () => orientation.current.setNeutral(poseRef.current.rotation),
      currentRotation: () => targets.rotation.current.clone(),
    }),
    [targets],
  );

  // Live (not a replay): the location calibration says where the hand is from how it's turned.
  const anchors = useRef<LocationAnchor[] | null>(null);
  useEffect(() => {
    const load = () => {
      anchors.current = sign ? null : loadAnchors(drawn);
      if (!anchors.current) targets.anchored = false;
    };
    load();
    window.addEventListener(LOCATIONS_CHANGED, load);
    return () => window.removeEventListener(LOCATIONS_CHANGED, load);
  }, [drawn, sign, targets]);

  // Which way the sensor sits on the glove decides which way every twist and tilt goes.
  const mountKey = JSON.stringify(mount ?? null);
  useEffect(() => {
    orientation.current.setMount(mount ?? loadMount(drawn) ?? DEFAULT_MOUNT, drawn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mountKey, drawn, resetKey]);

  // Every packet: update the bends, the orientation filter and the movement. No React re-render.
  useEffect(() => {
    if (!connected) return;
    const o = orientation.current;
    o.reset();
    imuSince.current = null;
    targets.rotation.current.copy(poseRef.current.rotation);
    targets.offset.set(0, 0, 0);
    targets.anchored = false;
    return subscribe((f) => {
      if (script?.current) return;
      targets.bends.current = bendsFromRaw(f.fingers, calibrationRef.current, targets.bends.current);
      o.filter.update(f.t, f.acc, f.gyr);
      if (!o.filter.ready) return;
      o.updateMotion(f.t, f.acc, f.gyr);
      imuSince.current ??= f.t;
      // Tilt comes from gravity; the neutral pose only decides which way is "facing the screen".
      if (!o.hasNeutral && f.t - imuSince.current > autoNeutralMs) o.setNeutral(poseRef.current.rotation);
      const wasReady = o.hasNeutral;
      o.modelRotation(targets.rotation.current);
      // Movement from the accelerometer (integrated twice) drifts and wobbles: live, the hand
      // stays at its spot. Replays keep it, so a recorded circle or tap still shows.
      if (sign) o.modelOffset(targets.offset);
      else targets.offset.set(0, 0, 0);
      if (anchors.current && o.hasNeutral) {
        if (!wasReady) locationRotation.current.copy(targets.rotation.current);
        else locationRotation.current.slerp(targets.rotation.current, LOCATION_SMOOTHING);
        targets.anchored = !!anchorFor(locationRotation.current, anchors.current, drawn === "R" ? 1 : -1, targets.anchor);
      }
    });
  }, [connected, subscribe, targets, resetKey, autoNeutralMs, drawn, sign]);

  // Motion sensor dropped: ease back to upright rather than freezing at an odd angle.
  useEffect(() => {
    if (connected && !imuLive) {
      targets.rotation.current.copy(poseRef.current.rotation);
      targets.offset.set(0, 0, 0);
      targets.anchored = false;
      orientation.current.reset();
      imuSince.current = null;
    }
  }, [connected, imuLive, targets]);

  return (
    <div className={className}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: CAMERAS[view].pos.toArray() as [number, number, number], fov: FOV }}
        gl={{ antialias: true, alpha: true }}
        aria-label="Live 3D view of the glove hand"
        role="img"
      >
        <CameraRig view={view} focus={focus} />
        <hemisphereLight args={["#ffffff", "#d9d2c6", 1.1]} />
        <directionalLight position={[2.5, 4, 5]} intensity={1.9} />
        <directionalLight position={[-3, 1.5, -2]} intensity={0.7} color="#cfe3ff" />
        <HandRig view={view} hand={drawn} targets={targets} pose={pose} focus={focus} />
        <Idle active={!connected} targets={targets} script={script} />
        {script && <ScriptDriver script={script} targets={targets} hand={drawn} />}
      </Canvas>
    </div>
  );
});

export default LiveHand;

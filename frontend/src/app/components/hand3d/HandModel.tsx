/**
 * A procedural 3D hand (no model file to load), drawn as the wearer's hand seen in
 * a mirror: fingers up, palm facing the viewer, a right hand's thumb on the viewer's left.
 * Each long finger is three bones; the thumb is three bones from a base that swings
 * across the palm as it bends. The fingertips carry the app's finger inks.
 *
 * Everything moves inside useFrame, from refs, so 50 Hz glove data never re-renders React.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Hand } from "../../lib/hands";
import { useTheme } from "../../lib/theme";

/** Thumb, index, middle, ring, pinky (matches the glove's sensor order). */
const FINGER_COLORS = ["#e4572e", "#e39b0b", "#239b63", "#2c7da8", "#8455d0"];
const SKIN = "#efe8de";
const CUFF = "#1c1b22";
const CUFF_DARK = "#55525f";

/** Index → pinky: base x (thumb side is -x), base y, bone lengths, radius. */
const LONG_FINGERS = [
  { x: -0.325, y: 1.0, bones: [0.44, 0.27, 0.2], r: 0.112 },
  { x: -0.105, y: 1.04, bones: [0.48, 0.3, 0.21], r: 0.116 },
  { x: 0.115, y: 1.0, bones: [0.45, 0.28, 0.2], r: 0.11 },
  { x: 0.32, y: 0.93, bones: [0.35, 0.22, 0.18], r: 0.095 },
];
/** Max curl of each joint (knuckle, middle, tip) at a full fist, radians. */
const LONG_CURL = [1.45, 1.75, 1.15];
/** Slight spread when the hand is open, gone by the time it's a fist. */
const SPREAD = [0.1, 0.02, -0.05, -0.13];

const THUMB = { x: -0.3, y: 0.2, z: 0.06, bones: [0.42, 0.3, 0.24], r: 0.115 };

/**
 * Smoothing that adapts to the size of the change (per second; higher follows faster).
 * Small changes are mostly sensor noise, so they're followed slowly and the hand holds
 * steady; big ones are real movements, so they're followed quickly and nothing lags.
 */
const FINGER_RATE = { slow: 3.5, fast: 18, big: 0.25 };
const ROTATION_RATE = { slow: 2.5, fast: 14, big: 0.35 };
/** Changes smaller than this (bend 0–1 / radians) only count as noise. */
const FINGER_NOISE = 0.03;
const ROTATION_NOISE = 0.03;

function adaptiveRate(change: number, noise: number, r: { slow: number; fast: number; big: number }) {
  const k = Math.min(1, Math.max(0, (change - noise) / (r.big - noise)));
  return r.slow + (r.fast - r.slow) * k * k;
}

/** How much of the finger's colour the fingertip takes (the rest is skin). */
const TIP_TINT = 0.55;

const PALM_W = 0.94;
const PALM_H = 1.06;
const PALM_D = 0.3;

function roundedPalmGeometry() {
  const r = 0.2;
  const w = PALM_W - 0.12;
  const h = PALM_H - 0.1;
  const x0 = -w / 2;
  const y0 = 0.05;
  // Narrower at the wrist than at the knuckles, like a real palm.
  const inset = 0.08;
  const s = new THREE.Shape();
  s.moveTo(x0 + inset + r, y0);
  s.lineTo(x0 + w - inset - r, y0);
  s.quadraticCurveTo(x0 + w - inset, y0, x0 + w - inset * 0.6, y0 + r);
  s.quadraticCurveTo(x0 + w, y0 + h * 0.55, x0 + w, y0 + h - r * 0.6);
  s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r * 0.6, y0 + h);
  s.lineTo(x0 + r * 0.6, y0 + h);
  s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r * 0.6);
  s.quadraticCurveTo(x0, y0 + h * 0.55, x0 + inset * 0.6, y0 + r);
  s.quadraticCurveTo(x0 + inset, y0, x0 + inset + r, y0);
  const depth = PALM_D - 0.12;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 6, curveSegments: 16 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

type Bone = { group: THREE.Group; len: number };

/** A chain of bones: each bone's group sits at the end of the one before it. */
function Chain({ bones, r, tipColor, skin, register }: {
  bones: number[];
  r: number;
  tipColor: THREE.Material;
  skin: THREE.Material;
  register: (bones: Bone[]) => void;
}) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  // Each bone a little thinner than the one before, like a real finger.
  const geos = useMemo(() => bones.map((len, i) => new THREE.CapsuleGeometry(r * (1 - i * 0.09), len, 8, 18)), [bones, r]);

  const build = (i: number): JSX.Element | null => {
    if (i >= bones.length) return null;
    const len = bones[i];
    return (
      <group
        ref={(g) => {
          refs.current[i] = g;
          if (refs.current.length === bones.length && refs.current.every(Boolean)) {
            register(refs.current.map((grp, k) => ({ group: grp!, len: bones[k] })));
          }
        }}
        position={i === 0 ? [0, 0, 0] : [0, bones[i - 1], 0]}
      >
        <mesh geometry={geos[i]} material={i === bones.length - 1 ? tipColor : skin} position={[0, len / 2, 0]} />
        {build(i + 1)}
      </group>
    );
  };
  return build(0);
}

export type HandTargets = {
  /** Five bends, 0 straight to 1 fist. */
  bends: MutableRefObject<number[]>;
  /** Hand rotation in model space. */
  rotation: MutableRefObject<THREE.Quaternion>;
};

export default function HandModel({ hand, targets, pivotRef, forearm = true }: {
  hand: Hand;
  targets: HandTargets;
  /** Receives the wrist group, so an arm can follow the hand's smoothed rotation. */
  pivotRef?: MutableRefObject<THREE.Group | null>;
  /** Draw a short forearm below the cuff (the close-up); off when a body draws the arm. */
  forearm?: boolean;
}) {
  // Soft, matte skin: a little sheen at grazing angles reads as skin rather than plastic.
  const skin = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.58, metalness: 0, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color("#ffe3d3") }),
    [],
  );
  const cuff = useMemo(() => new THREE.MeshStandardMaterial({ color: CUFF, roughness: 0.5, metalness: 0.05 }), []);
  const { dark } = useTheme();
  useEffect(() => {
    cuff.color.set(dark ? CUFF_DARK : CUFF);
  }, [dark, cuff]);
  // Fingertips are tinted with the finger's colour (as in the app's finger bars), not painted.
  const tips = useMemo(
    () => FINGER_COLORS.map((c) => new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(SKIN).lerp(new THREE.Color(c), TIP_TINT), roughness: 0.5, sheen: 0.3, sheenColor: new THREE.Color("#ffffff"),
    })),
    [],
  );
  const palmGeo = useMemo(roundedPalmGeometry, []);
  const cuffGeo = useMemo(() => new THREE.CylinderGeometry(0.41, 0.43, 0.3, 40, 1), []);
  /** Knuckle row: blends the finger bases into the palm, so the fingers don't look stuck on. */
  const knuckleGeo = useMemo(() => new THREE.CapsuleGeometry(0.115, 0.6, 8, 20), []);
  /** The mound at the base of the thumb, joining it to the palm. */
  const moundGeo = useMemo(() => new THREE.SphereGeometry(1, 24, 18), []);
  const forearmGeo = useMemo(() => new THREE.CylinderGeometry(0.43, 0.46, 0.5, 40, 1, true), []);

  const pivot = useRef<THREE.Group | null>(null);
  const fingers = useRef<(Bone[] | null)[]>([null, null, null, null, null]);
  const thumbBase = useRef<THREE.Group>(null);
  const shown = useRef([0.15, 0.15, 0.15, 0.15, 0.15]);

  useFrame((_, dt) => {
    const step = Math.min(dt, 0.1);
    const target = targets.bends.current;
    for (let i = 0; i < 5; i++) {
      const t = Math.max(0, Math.min(1, target[i] ?? 0));
      const d = t - shown.current[i];
      const kf = 1 - Math.exp(-adaptiveRate(Math.abs(d), FINGER_NOISE, FINGER_RATE) * step);
      shown.current[i] += d * kf;
    }
    const b = shown.current;

    // Long fingers: each joint curls toward the palm (+Z); the tip joint follows the middle one.
    for (let f = 0; f < 4; f++) {
      const chain = fingers.current[f + 1];
      if (!chain) continue;
      const bend = b[f + 1];
      chain[0].group.rotation.set(LONG_CURL[0] * bend, 0, SPREAD[f] * (1 - bend));
      chain[1].group.rotation.x = LONG_CURL[1] * Math.min(1, bend * 1.1);
      chain[2].group.rotation.x = LONG_CURL[2] * Math.min(1, bend * 1.15);
    }

    // Thumb: out to the side when straight; swings in front of the palm and folds as it bends.
    const tb = b[0];
    // The base swings from out to the side to in front of the palm; the two outer joints
    // then fold toward the pinky side (+X), the way a real thumb folds across the palm.
    if (thumbBase.current) thumbBase.current.rotation.set(0.15 + 0.6 * tb, 0, 0.85 - 0.95 * tb);
    const thumb = fingers.current[0];
    if (thumb) {
      thumb[1].group.rotation.set(0.15 * tb, 0, -0.8 * tb);
      thumb[2].group.rotation.set(0.1 * tb, 0, -0.85 * tb);
    }

    if (pivot.current) {
      const angle = pivot.current.quaternion.angleTo(targets.rotation.current);
      const kr = 1 - Math.exp(-adaptiveRate(angle, ROTATION_NOISE, ROTATION_RATE) * step);
      pivot.current.quaternion.slerp(targets.rotation.current, kr);
    }
  });

  const register = (i: number) => (bones: Bone[]) => {
    fingers.current[i] = bones;
  };

  return (
    // The pivot is the wrist: the hand turns about it.
    <group
      ref={(g) => {
        pivot.current = g;
        if (pivotRef) pivotRef.current = g;
      }}
    >
      {/* A left glove is the right-hand model mirrored. */}
      <group scale={[hand === "L" ? -1 : 1, 1, 1]}>
        <mesh geometry={palmGeo} material={skin} />
        <mesh geometry={knuckleGeo} material={skin} position={[0.0, 0.95, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1.15]} />
        <mesh geometry={moundGeo} material={skin} position={[-0.27, 0.34, 0.01]} rotation={[0, 0, 0.4]} scale={[0.15, 0.27, 0.15]} />
        <mesh geometry={cuffGeo} material={cuff} position={[0, -0.06, 0]} scale={[1, 1, 0.62]} />
        {forearm && <mesh geometry={forearmGeo} material={skin} position={[0, -0.45, 0]} scale={[1, 1, 0.62]} />}

        {LONG_FINGERS.map((f, i) => (
          <group key={i} position={[f.x, f.y - 0.06, 0]}>
            <Chain bones={f.bones} r={f.r} tipColor={tips[i + 1]} skin={skin} register={register(i + 1)} />
          </group>
        ))}

        <group position={[THUMB.x, THUMB.y, THUMB.z]}>
          <group ref={thumbBase}>
            <Chain bones={THUMB.bones} r={THUMB.r} tipColor={tips[0]} skin={skin} register={register(0)} />
          </group>
        </group>
      </group>
    </group>
  );
}

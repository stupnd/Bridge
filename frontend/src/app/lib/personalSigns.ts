/**
 * Signs taught by the wearer: a couple of takes of each sign, recorded on the
 * Translate page, recognized by nearest neighbours in the browser.
 *
 * Why: the team model (gloveModel.ts) scores ~10% on a session it wasn't trained on
 * (and 39-49% for the same person on another day), because readings shift with every
 * glove fitting. Two takes per sign from the current fitting score 90% (letters) and
 * 97% (words) when replayed back to back, with ~0.05 wrong signs per sign.
 *
 * Takes keep their raw packets, so features are recomputed with the current
 * calibration: recalibrating doesn't leave the taught signs on an old scale.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSensor } from "../context/SensorContext";
import type { FlexCalibration } from "./imu";
import { windowFeatures, type WindowFrame } from "./signFeatures";
import type { GloveModelState, Guess, Run } from "./gloveModel";

/** A still hand: taught like any sign, never typed. */
export const REST = "REST";

/** How long one take records. Moving signs need the whole motion in view. */
export const TAKE_MS = { static: 1500, moving: 2500 };
export const TAKES_PER_SIGN = 2;

// Live rules, picked by replaying held-out takes back to back (see the commit message).
const WINDOW_MS = 1500;
const STRIDE_MS = 250;
const MIN_FRAMES = 20;
const K = 3;
/** Share of the K neighbours that must agree (2 of 3). */
export const PERSONAL_MIN_VOTE = 0.6;
export const PERSONAL_STABLE_RUNS = 3;
/** A window further than this (in units of the usual gap between two takes of a sign) is no sign. */
const MAX_DISTANCE = 4;
/**
 * Confidence threshold: how much closer the window is to its best sign than to any other
 * sign, 0-1 (1 - nearest distance / nearest distance to a different sign). Near 0 means
 * the hand sits between two signs, which is where extra words came from (mid-transition).
 * Wearer-adjustable on the Translate page; saved in this browser.
 */
export const DEFAULT_PERSONAL_THRESHOLD = 0.35;
const THRESHOLD_KEY = "bridge-personal-threshold";

export function loadPersonalThreshold(): number {
  const v = Number(localStorage.getItem(THRESHOLD_KEY));
  return localStorage.getItem(THRESHOLD_KEY) !== null && Number.isFinite(v) ? Math.min(Math.max(v, 0), 0.95) : DEFAULT_PERSONAL_THRESHOLD;
}

/** The saved threshold, and a setter that saves it. */
export function usePersonalThreshold(): [number, (v: number) => void] {
  const [value, setValue] = useState(loadPersonalThreshold);
  const set = (v: number) => {
    setValue(v);
    localStorage.setItem(THRESHOLD_KEY, String(v));
  };
  return [value, set];
}

/** Random crops per take, like ml/train.py, so a sign isn't tied to one exact timing. */
const CROPS_PER_TAKE = 8;

export type Take = { id: string; label: string; moving: boolean; recordedAt: string; frames: WindowFrame[] };

/** J, Z and words/phrases are moving signs; single letters are held still. */
export function isMovingSign(label: string): boolean {
  return label.length > 1 && label !== REST ? true : label === "J" || label === "Z";
}

// ── Storage ──

const STORAGE_KEY = "bridge-personal-signs";
/** Where a two-glove build of the app kept takes per hand; read if nothing is saved under STORAGE_KEY. */
const PER_HAND_KEYS = [`${STORAGE_KEY}-L`, `${STORAGE_KEY}-R`];

export function loadTakes(): Take[] {
  try {
    for (const key of [STORAGE_KEY, ...PER_HAND_KEYS]) {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (Array.isArray(saved) && saved.length) return saved;
    }
  } catch {
    /* ignore */
  }
  return [];
}

export function saveTakes(takes: Take[]): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(takes));
    PER_HAND_KEYS.forEach((k) => localStorage.removeItem(k));
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

/** Packets as stored: times relative to the take's start, numbers rounded to keep storage small. */
export function toTakeFrames(frames: { t: number; fingers: number[]; acc: number[]; gyr: number[] }[]): WindowFrame[] {
  const t0 = frames[0]?.t ?? 0;
  const r = (v: number) => Math.round(v * 10) / 10;
  return frames.map((f) => ({ t: Math.round(f.t - t0), fingers: [...f.fingers], acc: f.acc.map(r), gyr: f.gyr.map(r) }));
}

// ── Model ──

/**
 * The least spread each feature is standardized by, so a feature that barely varies
 * across the taught takes (gyro, if only still letters were taught) doesn't turn
 * ordinary jitter into a huge distance. Order: FEATURE_NAMES in ml/features.py.
 */
const MIN_SPREAD = [
  ...Array(20).fill(0.03), // bend mean/std/min/max per finger
  0.03, // bend_range_max
  0.03, 0.03, 0.03, // gravity direction
  5, 5, 5, 5, 5, // gyro rms/peak/per-axis (deg/s)
  5, 5, 5, 5, // degrees turned
  10, // acc std (mg)
  0.5, // reversals
  5, 5, 5, 5, // peak tilt (degrees)
  5, 5, 5, // tilt swing (degrees)
  ...Array(9).fill(0.03), // gravity direction min/max/spread per axis
];

/** Small seeded generator, so the same takes always build the same model. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cropsOf(take: Take, rand: () => number): WindowFrame[][] {
  const f = take.frames;
  if (f.length < MIN_FRAMES) return [];
  const t0 = f[0].t;
  const dur = f[f.length - 1].t - t0;
  // Static signs can be cut short freely; moving signs keep most of the motion.
  const minLen = take.moving ? 0.85 * dur : Math.min(1000, dur);
  const out = [f];
  for (let i = 0; i < CROPS_PER_TAKE; i++) {
    const len = minLen + rand() * (dur - minLen);
    const start = t0 + rand() * (dur - len);
    const w = f.filter((p) => p.t >= start && p.t <= start + len);
    if (w.length >= MIN_FRAMES) out.push(w);
  }
  return out;
}

export class PersonalModel {
  readonly labels: string[];
  private X: Float32Array[] = [];
  private y: string[] = [];
  private mean: number[] = [];
  private spread: number[] = [];
  private scale = 1;

  constructor(takes: Take[], private calibration: FlexCalibration) {
    const rand = seeded(1);
    const owner: string[] = [];
    const raw: Float32Array[] = [];
    for (const take of takes) {
      for (const w of cropsOf(take, rand)) {
        raw.push(windowFeatures(w, calibration.open, calibration.closed));
        this.y.push(take.label);
        owner.push(take.id);
      }
    }
    this.labels = [...new Set(this.y)].sort();
    if (!raw.length) return;

    const n = raw[0].length;
    for (let j = 0; j < n; j++) {
      const col = raw.map((x) => x[j]);
      const m = col.reduce((a, b) => a + b, 0) / col.length;
      const sd = Math.sqrt(col.reduce((a, b) => a + (b - m) ** 2, 0) / col.length);
      this.mean.push(m);
      this.spread.push(Math.max(sd, MIN_SPREAD[j] ?? 1e-3));
    }
    this.X = raw.map((x) => this.standardize(x));

    // The usual distance between two takes of the same sign: each window's nearest
    // same-sign window from a *different* take (crops of one take are near copies).
    const gaps: number[] = [];
    for (let i = 0; i < this.X.length; i++) {
      let best = Infinity;
      for (let j = 0; j < this.X.length; j++) {
        if (owner[j] !== owner[i] && this.y[j] === this.y[i]) best = Math.min(best, dist(this.X[i], this.X[j]));
      }
      if (best < Infinity) gaps.push(best);
    }
    // With one take per sign there's nothing to compare: fall back to the nearest other take of any sign.
    if (!gaps.length) {
      for (let i = 0; i < this.X.length; i++) {
        let best = Infinity;
        for (let j = 0; j < this.X.length; j++) if (owner[j] !== owner[i]) best = Math.min(best, dist(this.X[i], this.X[j]));
        if (best < Infinity) gaps.push(best / 2);
      }
    }
    gaps.sort((a, b) => a - b);
    this.scale = gaps.length ? Math.max(gaps[Math.floor(gaps.length / 2)], 1e-3) : 1;
  }

  get ready() {
    return this.labels.filter((l) => l !== REST).length > 0;
  }

  private standardize(x: Float32Array): Float32Array {
    return Float32Array.from(x, (v, j) => (v - this.mean[j]) / this.spread[j]);
  }

  /**
   * Vote shares of the K nearest taught windows, how far the nearest one is (1 = usual gap),
   * and the confidence: 1 - (nearest distance / nearest distance to a different sign).
   */
  predict(frames: WindowFrame[]): { top: Guess[]; distance: number; confidence: number } {
    const x = this.standardize(windowFeatures(frames, this.calibration.open, this.calibration.closed));
    const all = this.X.map((v, i) => ({ d: dist(v, x), label: this.y[i] })).sort((a, b) => a.d - b.d);
    const nearest = all.slice(0, K);
    const votes = new Map<string, number>();
    for (const n of nearest) votes.set(n.label, (votes.get(n.label) ?? 0) + 1 / nearest.length);
    const top = [...votes].map(([label, prob]) => ({ label, prob })).sort((a, b) => b.prob - a.prob);
    const best = all[0];
    const rival = best && all.find((n) => n.label !== best.label);
    // Only one sign taught: nothing to confuse it with.
    const confidence = !best ? 0 : !rival ? 1 : rival.d > 0 ? 1 - best.d / rival.d : 0;
    return { top, distance: best ? best.d / this.scale : Infinity, confidence };
  }
}

function dist(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
}

/** Same output rules as GloveRecognizer: a sign is typed once K runs agree, not again until something else wins. */
export class PersonalRecognizer {
  private frames: WindowFrame[] = [];
  private recent: (string | null)[] = [];
  private lastRun = -Infinity;
  private lastEmitted: string | null = null;

  /** `threshold()` is read on every run, so moving the slider applies at once without a reset. */
  constructor(
    private model: PersonalModel,
    private threshold: () => number = () => DEFAULT_PERSONAL_THRESHOLD,
  ) {}

  push(frame: WindowFrame): (Run & { distance: number; confidence: number }) | null {
    const t = frame.t;
    this.frames.push(frame);
    while (this.frames.length && t - this.frames[0].t > WINDOW_MS) this.frames.shift();
    if (t - this.lastRun < STRIDE_MS) return null;
    if (this.frames.length < MIN_FRAMES || t - this.frames[0].t < 0.8 * WINDOW_MS) return null;
    this.lastRun = t;

    const { top, distance, confidence } = this.model.predict(this.frames);
    // Far from every taught sign, or about as close to another sign (mid-way between two): no sign.
    // Rest is exempt from the threshold, so resting the hand always clears the last sign.
    const isRest = top[0]?.label === REST;
    const accepted =
      top[0] && top[0].prob >= PERSONAL_MIN_VOTE && distance <= MAX_DISTANCE && (isRest || confidence >= this.threshold())
        ? top[0].label
        : null;
    this.recent = [...this.recent, accepted].slice(-PERSONAL_STABLE_RUNS);
    let agreeing = 0;
    for (let i = this.recent.length - 1; i >= 0 && this.recent[i] === accepted; i--) agreeing++;

    let emitted: string | null = null;
    if (this.recent.length === PERSONAL_STABLE_RUNS && agreeing === PERSONAL_STABLE_RUNS && accepted !== this.lastEmitted) {
      this.lastEmitted = accepted;
      if (accepted !== null && accepted !== REST) emitted = accepted;
    }
    return { top, accepted, agreeing, emitted, distance, confidence, phase: "reading", restLeft: 0 };
  }
}

/** Builds the model from the takes (with the current calibration) and runs it on live packets while `active`. */
export function usePersonalModel(
  active: boolean,
  takes: Take[],
  onSign: (label: string) => void,
  threshold: number = DEFAULT_PERSONAL_THRESHOLD,
): GloveModelState & { model: PersonalModel | null; confidence: number | null } {
  const { subscribe, calibration } = useSensor();
  const model = useMemo(() => (calibration && takes.length ? new PersonalModel(takes, calibration) : null), [takes, calibration]);
  const [state, setState] = useState<GloveModelState>({ status: "warming" });
  const [confidence, setConfidence] = useState<number | null>(null);
  const onSignRef = useRef(onSign);
  onSignRef.current = onSign;
  const thresholdRef = useRef(threshold);
  thresholdRef.current = threshold;

  useEffect(() => {
    if (!active || !model?.ready) return;
    const recognizer = new PersonalRecognizer(model, () => thresholdRef.current);
    setState({ status: "warming" });
    return subscribe((f) => {
      const run = recognizer.push({ t: f.t, fingers: f.fingers, acc: f.acc, gyr: f.gyr });
      if (!run) return;
      setState({ status: "running", run });
      setConfidence(run.confidence);
      if (run.emitted) onSignRef.current(run.emitted);
    });
  }, [active, model, subscribe]);

  return { ...state, model, confidence };
}

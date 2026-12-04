/**
 * The trained glove sign model (ml/ in the repo), running in the browser.
 *
 * Same model file and the same live logic as the Raspberry Pi (ml/sign_model.py):
 * keep the last 2.5 s of packets, run the model every 250 ms, and output a sign once
 * the same confident answer wins 3 runs in a row. It is not repeated until the hand
 * does something else. REST (a still hand) is never output.
 *
 * Two models, one per sign set (a smaller vocabulary is confused less): letters and
 * words. After retraining (`python ml/train.py --set letters` / `--set words`), copy
 * ml/models/sign_model_<set>.onnx to src/app/data/ and refresh
 * src/app/data/sign_model_meta_<set>.json from ml/models/model_meta_<set>.json.
 *
 * Words have a rest buffer: after a word is typed nothing is typed for REST_MS, and the
 * window starts empty after it, so the next word is judged only on what comes after (not
 * the end of the last word or the move between words). Same as the Pi's SignRecognizer.
 *
 * Each set also has a right-glove model (`--hand R`, files with an `_R` suffix), trained on
 * the left-glove recordings mirrored. The dominant hand's glove picks which one runs.
 */
import { useEffect, useRef, useState } from "react";
import * as ort from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import lettersUrl from "../data/sign_model_letters.onnx?url";
import lettersMeta from "../data/sign_model_meta_letters.json";
import wordsUrl from "../data/sign_model_words.onnx?url";
import wordsMeta from "../data/sign_model_meta_words.json";
import lettersRUrl from "../data/sign_model_letters_R.onnx?url";
import lettersRMeta from "../data/sign_model_meta_letters_R.json";
import wordsRUrl from "../data/sign_model_words_R.onnx?url";
import wordsRMeta from "../data/sign_model_meta_words_R.json";
import { useSensor } from "../context/SensorContext";
import { windowFeatures, type WindowFrame } from "./signFeatures";
import type { FlexCalibration } from "./imu";
import type { Hand } from "./hands";

export type SignSet = "letters" | "words";

export type ModelInfo = {
  labels: string[];
  minProbability: number;
  /** Stricter bars for signs that come up when nothing is being signed. */
  labelMinProbability: Record<string, number>;
  windowMs: number;
  minFrames: number;
  /** Rest buffer after each typed sign (ms); 0 = none. */
  restMs: number;
  /** How much data (ms) the window needs before the model runs; the full window if 0. */
  minSpanMs: number;
};

/**
 * Per set: NO needs 50% (it was 70% when older models typed it for relaxed hands; the current
 * model never did in held-out tests, and real NO read ~68% live). ME came up by itself while the hand was
 * held still or moving between signs; at 50% it was missed live, so ME is 40% (same as the Pi).
 * Words get a 1 s rest buffer and start reading after 1.2 s of data instead of a full window:
 * with held-out takes signed back to back that typed 98% of signs (63% with a 1.5 s rest and
 * 2 s of data, which made people repeat signs), ~2 s after the sign starts. Same as the Pi.
 * Letters run together and use the full window, so neither.
 */
const SET_RULES: Record<SignSet, { labelMinProbability: Record<string, number>; restMs: number; minSpanMs: number }> = {
  letters: { labelMinProbability: {}, restMs: 0, minSpanMs: 0 },
  words: { labelMinProbability: { NO: 0.5, ME: 0.4 }, restMs: 1000, minSpanMs: 1200 },
};

const MODELS: Record<Hand, Record<SignSet, { url: string; info: ModelInfo }>> = {
  L: {
    letters: { url: lettersUrl, info: infoFrom(lettersMeta, "letters") },
    words: { url: wordsUrl, info: infoFrom(wordsMeta, "words") },
  },
  R: {
    letters: { url: lettersRUrl, info: infoFrom(lettersRMeta, "letters") },
    words: { url: wordsRUrl, info: infoFrom(wordsRMeta, "words") },
  },
};

function infoFrom(
  m: { labels: string[]; min_probability: number; window_ms: number; min_frames: number },
  set: SignSet,
): ModelInfo {
  return {
    labels: m.labels,
    minProbability: m.min_probability,
    windowMs: m.window_ms,
    minFrames: m.min_frames,
    ...SET_RULES[set],
  };
}

export const REST = lettersMeta.rest_label;
export const modelInfo = (set: SignSet, hand: Hand = "L") => MODELS[hand][set].info;
const STRIDE_MS = 250;
export const STABLE_RUNS = 3;

ort.env.wasm.wasmPaths = { wasm: wasmUrl };
// One thread: multi-threaded wasm needs cross-origin isolation headers, and one run takes well under 1 ms.
ort.env.wasm.numThreads = 1;

const sessions: Partial<Record<`${Hand}-${SignSet}`, Promise<ort.InferenceSession>>> = {};
function loadSession(hand: Hand, set: SignSet) {
  const key = `${hand}-${set}` as const;
  sessions[key] ??= ort.InferenceSession.create(MODELS[hand][set].url).catch((err) => {
    delete sessions[key]; // allow a retry on the next mount
    throw err;
  });
  return sessions[key]!;
}

export type Guess = { label: string; prob: number };

/** One model run (every 250 ms once the window is full). */
export type Run = {
  /** Best guesses, most likely first. */
  top: Guess[];
  /** The top label if its share of the vote reaches the model's min probability, else null ("no sign"). */
  accepted: string | null;
  /** How many of the last runs in a row agree with `accepted` (up to STABLE_RUNS). */
  agreeing: number;
  /** Set on the run where a new sign is output. */
  emitted: string | null;
  /** "rest": the buffer after a typed sign; "ready": refilling the window after it; "reading": a model run. */
  phase: "reading" | "rest" | "ready";
  /** ms left in the rest buffer (0 outside it). */
  restLeft: number;
};

export class GloveRecognizer {
  private frames: WindowFrame[] = [];
  private recent: (string | null)[] = [];
  private lastRun = -Infinity;
  private lastEmitted: string | null = null;
  private busy = false;
  private restUntil = -Infinity;
  /** From a rest buffer until the first full window after it. */
  private afterRest = false;

  constructor(
    private session: ort.InferenceSession,
    private calibration: FlexCalibration,
    private info: ModelInfo,
  ) {}

  /** Add one packet. Resolves to a Run when the model ran, else null. */
  async push(frame: WindowFrame): Promise<Run | null> {
    const t = frame.t;
    const { windowMs, minFrames, minProbability, labelMinProbability, labels, restMs, minSpanMs } = this.info;
    const idle = (phase: "rest" | "ready"): Run => ({
      top: [], accepted: null, agreeing: 0, emitted: null, phase, restLeft: Math.max(0, this.restUntil - t),
    });

    // Rest buffer after a sign: packets are dropped.
    if (t < this.restUntil) {
      if (t - this.lastRun < STRIDE_MS) return null;
      this.lastRun = t;
      return idle("rest");
    }

    this.frames.push(frame);
    while (this.frames.length && t - this.frames[0].t > windowMs) this.frames.shift();

    if (this.busy || t - this.lastRun < STRIDE_MS) return null;
    // Nothing until a full window of data has arrived (less 2 packets of slack, since
    // packets older than the window are dropped and the span never quite reaches it).
    const needMs = minSpanMs > 0 ? minSpanMs : windowMs - 40;
    if (this.frames.length < Math.min(minFrames, Math.floor(needMs / 25)) || t - this.frames[0].t < needMs) {
      if (!this.afterRest) return null;
      this.lastRun = t;
      return idle("ready");
    }
    this.afterRest = false;
    this.lastRun = t;

    this.busy = true;
    let probs: Float32Array;
    try {
      const x = windowFeatures(this.frames, this.calibration.open, this.calibration.closed);
      const out = await this.session.run({ [this.session.inputNames[0]]: new ort.Tensor("float32", x, [1, x.length]) });
      probs = out[this.session.outputNames[1]].data as Float32Array;
    } finally {
      this.busy = false;
    }

    const top = Array.from(probs, (prob, i) => ({ label: labels[i], prob }))
      .sort((a, b) => b.prob - a.prob)
      .slice(0, 3);
    const bar = labelMinProbability[top[0].label] ?? minProbability;
    const accepted = top[0].prob >= bar ? top[0].label : null;
    this.recent = [...this.recent, accepted].slice(-STABLE_RUNS);

    let agreeing = 0;
    for (let i = this.recent.length - 1; i >= 0 && this.recent[i] === accepted; i--) agreeing++;

    let emitted: string | null = null;
    if (this.recent.length === STABLE_RUNS && agreeing === STABLE_RUNS && accepted !== this.lastEmitted) {
      this.lastEmitted = accepted;
      if (accepted !== null && accepted !== REST) emitted = accepted;
    }
    if (emitted && restMs > 0) {
      // Start the rest buffer with an empty window.
      this.restUntil = t + restMs;
      this.frames = [];
      this.recent = [];
      this.afterRest = true;
    }
    return { top, accepted, agreeing, emitted, phase: "reading", restLeft: 0 };
  }
}

export type GloveModelState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "warming" }
  | { status: "running"; run: Run };

/**
 * Runs the dominant hand's model on live glove packets while `active`. Calls `onSign` with each
 * newly recognized sign. Restarts (empty window) when the calibration changes or
 * when it is paused and resumed.
 */
export function useGloveModel(active: boolean, set: SignSet, onSign: (label: string) => void): GloveModelState {
  const { subscribe, calibration, setup } = useSensor();
  const hand = setup.dominant;
  const [state, setState] = useState<GloveModelState>({ status: "loading" });
  const onSignRef = useRef(onSign);
  onSignRef.current = onSign;

  useEffect(() => {
    if (!active || !calibration) return;
    let cancelled = false;
    let unsubscribe = () => {};
    setState({ status: "loading" });
    loadSession(hand, set).then(
      (session) => {
        if (cancelled) return;
        const recognizer = new GloveRecognizer(session, calibration, MODELS[hand][set].info);
        setState({ status: "warming" });
        unsubscribe = subscribe((f) => {
          recognizer
            .push({ t: f.t, fingers: f.fingers, acc: f.acc, gyr: f.gyr })
            .then((run) => {
              if (cancelled || !run) return;
              setState({ status: "running", run });
              if (run.emitted) onSignRef.current(run.emitted);
            })
            .catch((err) => console.error("Sign model run failed:", err));
        });
      },
      (err) => {
        console.error("Sign model failed to load:", err);
        if (!cancelled) setState({ status: "error", message: String(err?.message ?? err) });
      },
    );
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [active, set, hand, calibration, subscribe]);

  return state;
}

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
 */
import { useEffect, useRef, useState } from "react";
import * as ort from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import lettersUrl from "../data/sign_model_letters.onnx?url";
import lettersMeta from "../data/sign_model_meta_letters.json";
import wordsUrl from "../data/sign_model_words.onnx?url";
import wordsMeta from "../data/sign_model_meta_words.json";
import { useSensor } from "../context/SensorContext";
import { windowFeatures, type WindowFrame } from "./signFeatures";
import type { FlexCalibration } from "./imu";

export type SignSet = "letters" | "words";

export type ModelInfo = {
  labels: string[];
  minProbability: number;
  windowMs: number;
  minFrames: number;
};

const MODELS: Record<SignSet, { url: string; info: ModelInfo }> = {
  letters: { url: lettersUrl, info: infoFrom(lettersMeta) },
  words: { url: wordsUrl, info: infoFrom(wordsMeta) },
};

function infoFrom(m: { labels: string[]; min_probability: number; window_ms: number; min_frames: number }): ModelInfo {
  return { labels: m.labels, minProbability: m.min_probability, windowMs: m.window_ms, minFrames: m.min_frames };
}

export const REST = lettersMeta.rest_label;
export const modelInfo = (set: SignSet) => MODELS[set].info;
const STRIDE_MS = 250;
export const STABLE_RUNS = 3;

ort.env.wasm.wasmPaths = { wasm: wasmUrl };
// One thread: multi-threaded wasm needs cross-origin isolation headers, and one run takes well under 1 ms.
ort.env.wasm.numThreads = 1;

const sessions: Partial<Record<SignSet, Promise<ort.InferenceSession>>> = {};
function loadSession(set: SignSet) {
  sessions[set] ??= ort.InferenceSession.create(MODELS[set].url).catch((err) => {
    delete sessions[set]; // allow a retry on the next mount
    throw err;
  });
  return sessions[set]!;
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
};

export class GloveRecognizer {
  private frames: WindowFrame[] = [];
  private recent: (string | null)[] = [];
  private lastRun = -Infinity;
  private lastEmitted: string | null = null;
  private busy = false;

  constructor(
    private session: ort.InferenceSession,
    private calibration: FlexCalibration,
    private info: ModelInfo,
  ) {}

  /** Add one packet. Resolves to a Run when the model ran, else null. */
  async push(frame: WindowFrame): Promise<Run | null> {
    const t = frame.t;
    this.frames.push(frame);
    const { windowMs, minFrames, minProbability, labels } = this.info;
    while (this.frames.length && t - this.frames[0].t > windowMs) this.frames.shift();

    if (this.busy || t - this.lastRun < STRIDE_MS) return null;
    // Nothing until a full window of data has arrived (less 2 packets of slack, since
    // packets older than the window are dropped and the span never quite reaches it).
    if (this.frames.length < minFrames || t - this.frames[0].t < windowMs - 40) return null;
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
    const accepted = top[0].prob >= minProbability ? top[0].label : null;
    this.recent = [...this.recent, accepted].slice(-STABLE_RUNS);

    let agreeing = 0;
    for (let i = this.recent.length - 1; i >= 0 && this.recent[i] === accepted; i--) agreeing++;

    let emitted: string | null = null;
    if (this.recent.length === STABLE_RUNS && agreeing === STABLE_RUNS && accepted !== this.lastEmitted) {
      this.lastEmitted = accepted;
      if (accepted !== null && accepted !== REST) emitted = accepted;
    }
    return { top, accepted, agreeing, emitted };
  }
}

export type GloveModelState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "warming" }
  | { status: "running"; run: Run };

/**
 * Runs the model on live glove packets while `active`. Calls `onSign` with each
 * newly recognized sign. Restarts (empty window) when the calibration changes or
 * when it is paused and resumed.
 */
export function useGloveModel(active: boolean, set: SignSet, onSign: (label: string) => void): GloveModelState {
  const { subscribe, calibration } = useSensor();
  const [state, setState] = useState<GloveModelState>({ status: "loading" });
  const onSignRef = useRef(onSign);
  onSignRef.current = onSign;

  useEffect(() => {
    if (!active || !calibration) return;
    let cancelled = false;
    let unsubscribe = () => {};
    setState({ status: "loading" });
    loadSession(set).then(
      (session) => {
        if (cancelled) return;
        const recognizer = new GloveRecognizer(session, calibration, MODELS[set].info);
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
  }, [active, set, calibration, subscribe]);

  return state;
}

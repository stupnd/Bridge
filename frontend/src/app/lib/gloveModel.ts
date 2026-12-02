/**
 * The trained glove sign model (ml/ in the repo), running in the browser.
 *
 * Same model file and the same live logic as the Raspberry Pi (ml/sign_model.py):
 * keep the last 2.5 s of packets, run the model every 250 ms, and output a sign once
 * the same confident answer wins 3 runs in a row. It is not repeated until the hand
 * does something else. REST (a still hand) is never output.
 *
 * After retraining, copy ml/models/sign_model.onnx to src/app/data/ and update
 * src/app/data/sign_model_meta.json from ml/models/model_meta.json.
 */
import { useEffect, useRef, useState } from "react";
import * as ort from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import modelUrl from "../data/sign_model.onnx?url";
import meta from "../data/sign_model_meta.json";
import { useSensor } from "../context/SensorContext";
import { windowFeatures, type WindowFrame } from "./signFeatures";
import type { FlexCalibration } from "./imu";

export const MODEL_LABELS: string[] = meta.labels;
export const REST = meta.rest_label;
export const MIN_PROBABILITY: number = meta.min_probability;
const WINDOW_MS: number = meta.window_ms;
const MIN_FRAMES: number = meta.min_frames;
const STRIDE_MS = 250;
export const STABLE_RUNS = 3;

ort.env.wasm.wasmPaths = { wasm: wasmUrl };
// One thread: multi-threaded wasm needs cross-origin isolation headers, and one run takes well under 1 ms.
ort.env.wasm.numThreads = 1;

let sessionPromise: Promise<ort.InferenceSession> | null = null;
function loadSession() {
  sessionPromise ??= ort.InferenceSession.create(modelUrl).catch((err) => {
    sessionPromise = null; // allow a retry on the next mount
    throw err;
  });
  return sessionPromise;
}

export type Guess = { label: string; prob: number };

/** One model run (every 250 ms once the window is full). */
export type Run = {
  /** Best guesses, most likely first. */
  top: Guess[];
  /** The top label if its share of the vote reaches MIN_PROBABILITY, else null ("no sign"). */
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

  constructor(private session: ort.InferenceSession, private calibration: FlexCalibration) {}

  /** Add one packet. Resolves to a Run when the model ran, else null. */
  async push(frame: WindowFrame): Promise<Run | null> {
    const t = frame.t;
    this.frames.push(frame);
    while (this.frames.length && t - this.frames[0].t > WINDOW_MS) this.frames.shift();

    if (this.busy || t - this.lastRun < STRIDE_MS) return null;
    if (this.frames.length < MIN_FRAMES || t - this.frames[0].t < 0.8 * WINDOW_MS) return null;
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

    const top = Array.from(probs, (prob, i) => ({ label: MODEL_LABELS[i], prob }))
      .sort((a, b) => b.prob - a.prob)
      .slice(0, 3);
    const accepted = top[0].prob >= MIN_PROBABILITY ? top[0].label : null;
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
export function useGloveModel(active: boolean, onSign: (label: string) => void): GloveModelState {
  const { subscribe, calibration } = useSensor();
  const [state, setState] = useState<GloveModelState>({ status: "loading" });
  const onSignRef = useRef(onSign);
  onSignRef.current = onSign;

  useEffect(() => {
    if (!active || !calibration) return;
    let cancelled = false;
    let unsubscribe = () => {};
    setState({ status: "loading" });
    loadSession().then(
      (session) => {
        if (cancelled) return;
        const recognizer = new GloveRecognizer(session, calibration);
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
  }, [active, calibration, subscribe]);

  return state;
}

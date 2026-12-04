
"""
Live sign recognition on the Raspberry Pi.

Feed every BLE packet from one glove into SignRecognizer.push(); it keeps the
last `window_ms` of frames, runs the ONNX model a few times a second, and
returns a sign once the prediction has been confident and stable for a moment.

Needs only numpy + onnxruntime.

    rec = SignRecognizer()
    sign = rec.push(accX, accY, accZ, gyrX, gyrY, gyrZ,
                    f1, f2, f3, f4, f5)
    if sign:
        print(sign)
"""

import json
import time
from collections import deque
from pathlib import Path

import numpy as np
import onnxruntime as ort

from features import window_features

DEFAULT_MODEL_DIR = Path(__file__).resolve().parent / "models"


class SignRecognizer:

    def __init__(
        self,
        model_dir=DEFAULT_MODEL_DIR,
        stride_ms=250,
        stable_predictions=3,
        rest_ms=1000,
        min_span_ms=1200
    ):
        model_dir = Path(model_dir)

        self.meta = json.loads(
            (model_dir / "model_meta_words.json").read_text()
        )

        calib = json.loads(
            (model_dir / "calibration.json").read_text()
        )

        self.open = calib["open"]
        self.closed = calib["closed"]

        self.session = ort.InferenceSession(
            str(model_dir / "sign_model_words.onnx"),
            providers=["CPUExecutionProvider"]
        )

        self.input_name = self.session.get_inputs()[0].name

        self.labels = self.meta["labels"]
        self.window_ms = self.meta["window_ms"]
        self.min_frames = self.meta["min_frames"]
        self.min_probability = self.meta["min_probability"]
        self.rest_label = self.meta.get("rest_label", "REST")

        # Individual confidence thresholds
        self.confidence_thresholds = {
            # NO was 0.70 (it came up on relaxed hands with older models). With the current model
            # no fake NO appeared at any bar in held-out tests, and real NO read ~0.68 live.
            "NO": 0.50,
            # ME came up by itself while the hand was held still or moving between signs, but at
            # 0.5 it was missed live. At 0.4: all held-out ME takes caught, 14 fake ME in 562
            # holds/moves (19 at the default 0.35).
            "ME": 0.40,
        }

        # Rest buffer between words: after a sign is output, nothing is output for
        # rest_ms, and everything recorded until then is dropped, so the next sign
        # is judged only on what comes after it (not the end of the last word or
        # the move between words, which read as stray signs like NO).
        self.rest_ms = rest_ms
        # Start reading after this much data instead of a (near) full window. With held-out
        # takes signed back to back: 98% of signs typed, ~2 s after the sign starts (63% with
        # a 1.5 s rest and 2 s of data, which made people repeat signs).
        self.min_span_ms = min_span_ms
        self.rest_until_ms = -1e9

        self.stride_ms = stride_ms
        self.stable_predictions = stable_predictions

        self.frames = deque()
        self.recent = deque(maxlen=stable_predictions)

        self.last_run_ms = -1e9
        self.last_emitted = None

        self.t0 = time.monotonic()

    def push(
        self,
        ax, ay, az,
        gx, gy, gz,
        f1, f2, f3, f4, f5,
        t_ms=None
    ):
        """Add one packet. Returns a newly recognized sign, or None."""

        if t_ms is None:
            t_ms = (time.monotonic() - self.t0) * 1000.0

        # Resting after a sign: drop the packet
        if t_ms < self.rest_until_ms:
            return None

        self.frames.append(
            (t_ms, f1, f2, f3, f4, f5,
             ax, ay, az, gx, gy, gz)
        )

        # Remove frames outside the recognition window
        while (
            self.frames
            and t_ms - self.frames[0][0] > self.window_ms
        ):
            self.frames.popleft()

        # Wait until the next inference interval
        if t_ms - self.last_run_ms < self.stride_ms:
            return None

        # Ensure enough frames are available
        if (
            len(self.frames) < min(self.min_frames, int(self.min_span_ms / 25))
            or t_ms - self.frames[0][0] < self.min_span_ms
        ):
            return None

        self.last_run_ms = t_ms

        # Run model prediction
        label, prob = self.predict(np.array(self.frames))

        # Apply sign-specific confidence threshold
        threshold = self.confidence_thresholds.get(
            label,
            self.min_probability
        )

        # Only accept predictions meeting their confidence threshold
        if prob >= threshold:
            self.recent.append(label)
        else:
            self.recent.append(None)

        # Require consecutive stable predictions
        if (
            len(self.recent) == self.stable_predictions
            and len(set(self.recent)) == 1
        ):

            current = self.recent[0]

            # Only emit a new sign once
            if current != self.last_emitted:

                self.last_emitted = current

                if (
                    current is not None
                    and current != self.rest_label
                ):
                    # Start the rest buffer with an empty window
                    self.rest_until_ms = t_ms + self.rest_ms
                    self.frames.clear()
                    self.recent.clear()
                    return current

        return None

    def predict(self, frames):
        """
        frames: (n, 12) array in features.FRAME_COLUMNS order.

        Returns:
            (label, probability)
        """

        x = window_features(
            frames,
            self.open,
            self.closed
        )[None, :]

        _, probs = self.session.run(
            None,
            {self.input_name: x}
        )

        i = int(np.argmax(probs[0]))

        return (
            self.labels[i],
            float(probs[0][i])
        )

    def reset(self):
        """Reset recognition state."""

        self.frames.clear()
        self.recent.clear()
        self.rest_until_ms = -1e9

        self.last_emitted = None
        self.last_run_ms = -1e9

"""
Simulate the Pi's live recognizer on recorded data (no glove needed).

Used by replay.py (checks the exported model end to end) and train.py (picks the
confidence threshold from held-out recordings). The timing and output rules come
from sign_model.SignRecognizer itself (2.5 s window, a run every 250 ms, 3 agreeing
runs in a row, no repeats), so this tests the same logic the Pi runs.
"""
from collections import deque

import numpy as np

from features import window_features
from sign_model import SignRecognizer

LEAD_IN_MS = 1500  # hand held still before each sign, like a real user


def stream(arr):
    """Lead-in (first frame held), then the recording. arr: (n, 12) in FRAME_COLUMNS order."""
    t = arr[:, 0] - arr[0, 0]
    dt = np.median(np.diff(t)) or 25
    lead = np.repeat(arr[:1], int(LEAD_IN_MS / dt), axis=0)
    lead[:, 0] = np.arange(len(lead)) * dt
    body = arr.copy()
    body[:, 0] = t + lead[-1, 0] + dt
    return np.vstack([lead, body])


class SimRecognizer(SignRecognizer):
    """SignRecognizer with any predict_proba function, whose runs can be replayed
    at a different confidence threshold without recomputing the model."""

    def __init__(self, proba_fn, labels, window_ms, min_frames, rest_label,
                 min_probability=0.0, stride_ms=250, stable_predictions=3):
        self.proba_fn = proba_fn
        self.labels = list(labels)
        self.window_ms = window_ms
        self.min_frames = min_frames
        self.rest_label = rest_label
        self.min_probability = min_probability
        self.stride_ms = stride_ms
        self.stable_predictions = stable_predictions
        self.frames = deque()
        self.recent = deque(maxlen=stable_predictions)
        self.open = self.closed = None
        self._cached, self._runs = None, []
        self.reset()

    def predict(self, frames):
        if self._cached is not None:
            result = self._cached[len(self._runs)]
        else:
            probs = self.proba_fn(window_features(frames, self.open, self.closed)[None, :])[0]
            i = int(np.argmax(probs))
            result = (self.labels[i], float(probs[i]))
        self._runs.append(result)
        return result

    def run(self, arr, open_, closed, cached_runs=None):
        """Stream one recording. Returns (letters emitted, the (label, prob) of every run)."""
        self.open, self.closed = open_, closed
        self.reset()
        self._cached, self._runs = cached_runs, []
        return play(self, arr), self._runs


def play(rec, arr):
    """Push every packet of `stream(arr)` into a recognizer; return the letters it emitted."""
    emitted = []
    for t, f1, f2, f3, f4, f5, ax, ay, az, gx, gy, gz in stream(arr):
        letter = rec.push(ax, ay, az, gx, gy, gz, f1, f2, f3, f4, f5, t_ms=t)
        if letter:
            emitted.append(letter)
    return emitted


def outcome(target, emitted, rest_label):
    """correct / correct + extra / nothing / wrong. For REST, saying nothing is correct."""
    if target == rest_label:
        return "correct" if not emitted else "wrong"
    if emitted == [target]:
        return "correct"
    if target in emitted:
        return "correct + extra"
    return "nothing" if not emitted else "wrong"

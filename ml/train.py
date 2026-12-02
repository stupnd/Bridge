"""
Train the sign classifier on data_collected/processed/ and save it to ml/models/.
(Not deployed to the Raspberry Pi yet: copy ml/models/, features.py and sign_model.py over when ready.)

Steps:
  1. Cut every recording into windows (the full recording plus a few random crops,
     so the model copes with the Pi's sliding window not lining up perfectly).
  2. Turn each window into features with ml/features.py (the code the Pi will run too).
  3. Compare a few small models with cross-validation that keeps every crop of a
     recording in the same fold, so the score is honest.
  4. Refit the best one on everything and export it to ONNX, plus a JSON file with
     the labels, feature names and window settings needed to run it.

Outputs:
  ml/models/sign_model.onnx
  ml/models/model_meta.json
  ml/models/calibration.json   (latest training session; recalibrate per wearer)
  ml/report.md                                 (scores + confusion matrix)

Run:  python ml/prepare_data.py && python ml/train.py
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from features import FEATURE_NAMES, FRAME_COLUMNS, window_features  # noqa: E402

PROCESSED = ROOT / "data_collected" / "processed"
MODEL_DIR = ROOT / "ml" / "models"
REPORT = ROOT / "ml" / "report.md"

REST_LABEL = "REST"            # Collect-page samples with sign_type "none"
REST_ALIASES = {"HAND STILL"}  # labels recorded as "static" that are really "not signing"
MIN_RECORDINGS_PER_LABEL = 3   # after cleaning; rarer labels are left out of the model
WINDOW_MS = 2500               # live window on the Pi (= the Collect page's moving-sign window)
MIN_FRAMES = 20
MIN_PROBABILITY = 0.6          # fallback; normally picked by tune_threshold() below
# Confidence threshold (below it the Pi reports "no sign"): picked by streaming held-out
# recordings through the live recognizer. Highest share of exactly-right outputs while
# wrong outputs (wrong letter, or a letter during REST) stay at or below MAX_WRONG_RATE.
THRESHOLD_CANDIDATES = [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7]
MAX_WRONG_RATE = 0.05
CROPS_PER_RECORDING = 8
SEED = 0

# Data cleaning (see "Data cleaning" in report.md).
# A recording is dropped when its motion sensor dropped out: the accelerometer
# reads ~0 (|acc| < 50 mg; gravity alone is ~1000 mg) in more than 20% of packets,
# or all 6 accel/gyro values stop changing in more than half of them.
IMU_DEAD_MG = 50.0
IMU_DEAD_SHARE = 0.2
IMU_FROZEN_SHARE = 0.5
# A recording is also dropped when a flex sensor was disconnected for most of it:
# the raw value reads exactly 0 (open circuit, see report) in more than half the packets.
FINGER_DEAD_SHARE = 0.5
FINGER_NAMES = ["thumb", "index", "middle", "ring", "pinky"]
# Calibration values recorded while a sensor was faulty, replaced with a good value.
CALIBRATION_FIXES = {
    # aidan, 2026-11-27 16:21: the pinky read 0 (wire fault) during the fist, so every
    # pinky bend in this session (A x5, B x5) came out too low. Use the pinky fist value
    # from aidan's next session 19 min later (73748e5a, 16:40, same glove fitting).
    ("f58c92fe-c30b-42cb-8c86-a7bd5b65c154", "L"): {"closed_f5": 817},
}
# Different IDs used for the same person on the Collect page.
PARTICIPANT_ALIASES = {"2": "aidan"}
# Whole sessions left out of training (the raw files are kept).
EXCLUDED_SESSIONS = {
    "94304828-806d-425f-b9f6-23d5bafdbf0d":
        "Krisha, 2026-12-01 words session: the ring fist calibration (405) was too loose, so the "
        "ring sat clipped at 100% in most words. To be re-recorded.",
}


def model_candidates():
    return {
        "logistic_regression": make_pipeline(
            StandardScaler(), LogisticRegression(C=1.0, max_iter=2000)),
        "random_forest": make_pipeline(
            StandardScaler(), RandomForestClassifier(n_estimators=100, max_depth=8,
                                                     min_samples_leaf=2, random_state=SEED)),
        "knn_k3": make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=3)),
    }


def load():
    sessions = pd.read_csv(PROCESSED / "sessions.csv")
    samples = pd.read_csv(PROCESSED / "samples.csv")
    frames = pd.read_csv(PROCESSED / "frames.csv")
    samples = samples[samples.has_calibration]
    samples = samples.assign(participant_id=samples.participant_id.astype(str).replace(PARTICIPANT_ALIASES))
    excluded = [f"session `{sid[:8]}`: {(samples.session_id == sid).sum()} recordings. {why}"
                for sid, why in EXCLUDED_SESSIONS.items()]
    samples = samples[~samples.session_id.isin(EXCLUDED_SESSIONS)]
    label = samples.label.str.upper()
    samples = samples.assign(target=np.where((samples.sign_type == "none") | label.isin(REST_ALIASES),
                                             REST_LABEL, label))
    labels_before = set(samples.target)

    fixes = []
    for (sid, hand), cols in CALIBRATION_FIXES.items():
        row = (sessions.session_id == sid) & (sessions.hand == hand)
        for col, value in cols.items():
            if row.any():
                fixes.append(f"session `{sid[:8]}` ({hand}): `{col}` {sessions.loc[row, col].iloc[0]} -> {value}")
                sessions.loc[row, col] = value

    def describe(r):
        return f"{r.label} rep {r.rep} (session `{r.session_id[:8]}`, sample `{r.sample_id[:8]}`)"

    by_rec = frames.groupby(["sample_id", "hand"])
    imu = by_rec.apply(imu_dropout, include_groups=False).rename("imu_dropout")
    samples = samples.join(imu, on=["sample_id", "hand"])
    dropped_imu = samples[samples.imu_dropout.fillna(False).astype(bool)]
    samples = samples.drop(index=dropped_imu.index).drop(columns="imu_dropout")

    dead = by_rec.apply(dead_fingers, include_groups=False).rename("dead_fingers")
    samples = samples.join(dead, on=["sample_id", "hand"])
    dropped_finger = samples[samples.dead_fingers.fillna("") != ""]
    samples = samples.drop(index=dropped_finger.index).drop(columns="dead_fingers")

    counts = samples.target.value_counts()
    rare = counts[counts < MIN_RECORDINGS_PER_LABEL]
    samples = samples[~samples.target.isin(rare.index)]
    lost = sorted(labels_before - set(counts.index))   # every recording was dropped

    cleaning = {
        "excluded_sessions": excluded,
        "calibration_fixes": fixes,
        "rest_aliases": sorted(REST_ALIASES),
        "dropped_imu_dropout": [describe(r) for r in dropped_imu.itertuples()],
        "dropped_dead_finger": [f"{describe(r)}: {r.dead_fingers}" for r in dropped_finger.itertuples()],
        "dropped_rare_labels": [f"{k} ({v} usable)" for k, v in rare.items()] + [f"{k} (0 usable)" for k in lost],
    }
    return sessions, samples, frames, cleaning


def dead_fingers(g):
    """Names of fingers whose sensor read 0 in more than FINGER_DEAD_SHARE of packets ('' if none)."""
    share = (g[[f"raw_f{i}" for i in range(1, 6)]] == 0).mean().to_numpy()
    return ", ".join(n for n, s in zip(FINGER_NAMES, share) if s > FINGER_DEAD_SHARE)


def imu_dropout(g):
    """True when a recording's motion sensor dropped out (see IMU_* above)."""
    acc = g[["ax", "ay", "az"]].to_numpy(dtype=float)
    dead = (np.linalg.norm(acc, axis=1) < IMU_DEAD_MG).mean()
    motion = g.sort_values("frame_idx")[["ax", "ay", "az", "gx", "gy", "gz"]].to_numpy(dtype=float)
    frozen = (np.abs(np.diff(motion, axis=0)).sum(axis=1) == 0).mean() if len(motion) > 1 else 0.0
    return bool(dead > IMU_DEAD_SHARE or frozen > IMU_FROZEN_SHARE)


def build_windows(sessions, samples, frames):
    """One row per window: features, label, and the recording it came from."""
    rng = np.random.default_rng(SEED)
    calib = {(r.session_id, r.hand): ([r[f"open_f{i}"] for i in range(1, 6)],
                                      [r[f"closed_f{i}"] for i in range(1, 6)])
             for _, r in sessions.iterrows()}
    by_sample = {k: g.sort_values("frame_idx")[FRAME_COLUMNS].to_numpy()
                 for k, g in frames.groupby(["sample_id", "hand"])}

    X, y, groups, sessions_of, is_full = [], [], [], [], []
    for s in samples.itertuples():
        arr = by_sample[(s.sample_id, s.hand)]
        open_, closed = calib[(s.session_id, s.hand)]
        t = arr[:, 0]
        dur = t[-1] - t[0]
        # Static poses can be cut short freely; moving signs keep most of the motion.
        min_len = min(1000.0, dur) if s.sign_type != "moving" else 0.85 * dur
        windows = [(t[0], t[-1], True)]
        for _ in range(CROPS_PER_RECORDING):
            length = rng.uniform(min_len, dur)
            start = t[0] + rng.uniform(0, dur - length)
            windows.append((start, start + length, False))
        for a, b, full in windows:
            w = arr[(t >= a) & (t <= b)]
            if len(w) < MIN_FRAMES:
                continue
            X.append(window_features(w, open_, closed))
            y.append(s.target)
            groups.append(s.sample_id)
            sessions_of.append(s.session_id)
            is_full.append(full)
    return (np.vstack(X), np.array(y), np.array(groups), np.array(sessions_of), np.array(is_full))


def grouped_cv(model, X, y, groups, is_full):
    """Accuracy on held-out recordings (all windows, and full recordings only)."""
    n_splits = min(5, pd.Series(y).groupby(groups).first().value_counts().min())
    cv = StratifiedGroupKFold(n_splits=n_splits, shuffle=True, random_state=SEED)
    pred = np.empty_like(y)
    for train, test in cv.split(X, y, groups):
        pred[test] = model.fit(X[train], y[train]).predict(X[test])
    return accuracy_score(y, pred), accuracy_score(y[is_full], pred[is_full]), pred


def cross_session(model, X, y, sess):
    """Leave-one-session-out: train on the other sessions, test on this one.

    This is the score that matters for the Pi: every time someone puts the glove
    on is a new session. Only labels present in training are tested. Returns the
    mean over sessions, or None with a single session.
    """
    scores = []
    for held in dict.fromkeys(sess):
        train = sess != held
        test = ~train & np.isin(y, np.unique(y[train]))
        if train.any() and test.any():
            scores.append(accuracy_score(y[test], model.fit(X[train], y[train]).predict(X[test])))
    return float(np.mean(scores)) if scores else None


def tune_threshold(model_name, sessions, samples, frames):
    """Pick the confidence threshold from held-out recordings streamed like on the Pi.

    Each fold trains on the other recordings, then streams the held-out ones through
    live_sim.SimRecognizer (the Pi's window, stride and 3-in-a-row rules). The model
    runs are recorded once and replayed at every candidate threshold.
    Returns (chosen threshold, {threshold: {outcome: share}}).
    """
    from collections import Counter
    from live_sim import SimRecognizer, outcome

    calib = sessions.set_index(["session_id", "hand"])
    by_sample = {k: g.sort_values("frame_idx")[FRAME_COLUMNS].to_numpy()
                 for k, g in frames.groupby(["sample_id", "hand"])}
    samples = samples.reset_index(drop=True)
    n_splits = min(5, samples.target.value_counts().min())
    cv = StratifiedGroupKFold(n_splits=n_splits, shuffle=True, random_state=SEED)

    streams = []   # (target, packets, open, closed, model runs)
    for tr, te in cv.split(samples, samples.target, samples.sample_id):
        Xtr, ytr, *_ = build_windows(sessions, samples.iloc[tr], frames)
        model = model_candidates()[model_name].fit(Xtr, ytr)
        sim = SimRecognizer(model.predict_proba, model.classes_, WINDOW_MS, MIN_FRAMES, REST_LABEL)
        for s in samples.iloc[te].itertuples():
            c = calib.loc[(s.session_id, s.hand)]
            open_ = [c[f"open_f{i}"] for i in range(1, 6)]
            closed = [c[f"closed_f{i}"] for i in range(1, 6)]
            arr = by_sample[(s.sample_id, s.hand)]
            _, runs = sim.run(arr, open_, closed)
            streams.append((s.target, arr, open_, closed, runs))

    replay = SimRecognizer(None, [], WINDOW_MS, MIN_FRAMES, REST_LABEL)
    table = {}
    for th in THRESHOLD_CANDIDATES:
        replay.min_probability = th
        counts = Counter(outcome(target, replay.run(arr, o, c, cached_runs=runs)[0], REST_LABEL)
                         for target, arr, o, c, runs in streams)
        table[th] = {k: counts[k] / len(streams) for k in ("correct", "correct + extra", "nothing", "wrong")}

    ok = [th for th in THRESHOLD_CANDIDATES if table[th]["wrong"] <= MAX_WRONG_RATE]
    if ok:
        chosen = max(ok, key=lambda th: (table[th]["correct"], th))
    else:
        chosen = min(THRESHOLD_CANDIDATES, key=lambda th: (table[th]["wrong"], -th))
    return chosen, table


def export_onnx(model, n_features, path):
    from skl2onnx import to_onnx
    from skl2onnx.common.data_types import FloatTensorType
    onx = to_onnx(model, initial_types=[("features", FloatTensorType([None, n_features]))],
                  options={id(model): {"zipmap": False}}, target_opset=17)
    path.write_bytes(onx.SerializeToString())


def check_onnx(path, model, X):
    import onnxruntime as ort
    sess = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
    labels, probs = sess.run(None, {"features": X.astype(np.float32)})
    assert (labels == model.predict(X)).all(), "ONNX labels differ from scikit-learn"
    # ONNX keeps tree thresholds in float32, so a feature sitting exactly on a threshold
    # can shift one tree's vote (~0.004 for 100 trees and 27 classes). Labels must match exactly.
    assert np.allclose(probs, model.predict_proba(X), atol=1e-2), "ONNX probabilities differ"


def main():
    sessions, samples, frames, cleaning = load()
    for f in cleaning["calibration_fixes"]:
        print(f"Calibration fix: {f}")
    print(f"Dropped {len(cleaning['dropped_imu_dropout'])} recordings with motion-sensor dropout")
    print(f"Dropped {len(cleaning['dropped_dead_finger'])} recordings with a disconnected flex sensor")
    print(f"Left out labels: {', '.join(cleaning['dropped_rare_labels']) or 'none'}")
    X, y, groups, sess, is_full = build_windows(sessions, samples, frames)
    labels = sorted(map(str, set(y)))
    print(f"{len(samples)} recordings -> {len(X)} windows, {X.shape[1]} features, labels {labels}")

    results = {}
    for name, model in model_candidates().items():
        acc_all, acc_full, pred = grouped_cv(model, X, y, groups, is_full)
        xs = cross_session(model, X, y, sess)
        results[name] = dict(cv_windows=acc_all, cv_full=acc_full, cross_session=xs, pred=pred)
        print(f"  {name:20s} CV windows {acc_all:.3f}  full recordings {acc_full:.3f}  "
              f"cross-session {'n/a' if xs is None else f'{xs:.3f}'}")

    # Best = generalizes to a new session; then held-out recordings. Ties go to the earlier model.
    best = max(results, key=lambda n: (results[n]["cross_session"] or 0, results[n]["cv_windows"]))
    model = model_candidates()[best].fit(X, y)
    print(f"Chosen: {best}")

    min_probability, threshold_table = tune_threshold(best, sessions, samples, frames)
    for th, r in threshold_table.items():
        print(f"  threshold {th:.2f}: right {r['correct']:.0%}  right+extra {r['correct + extra']:.0%}  "
              f"silent {r['nothing']:.0%}  wrong {r['wrong']:.0%}" + ("  <- chosen" if th == min_probability else ""))

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    onnx_path = MODEL_DIR / "sign_model.onnx"
    export_onnx(model, X.shape[1], onnx_path)
    check_onnx(onnx_path, model, X)

    meta = {
        "model": best,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "labels": list(model.classes_),
        "rest_label": REST_LABEL,
        "feature_names": FEATURE_NAMES,
        "frame_columns": FRAME_COLUMNS,
        "window_ms": WINDOW_MS,
        "min_frames": MIN_FRAMES,
        "min_probability": min_probability,
        "threshold_tuning": {f"{th:.2f}": {k: round(v, 4) for k, v in r.items()}
                             for th, r in threshold_table.items()},
        "hands": sorted(samples.hand.unique()),
        "training_data": {
            "recordings": int(len(samples)),
            "windows": int(len(X)),
            "participants": sorted(map(str, samples.participant_id.unique())),
            "sessions": int(samples.session_id.nunique()),
            "per_label": {k: int(v) for k, v in samples.target.value_counts().sort_index().items()},
            # Labels the leave-one-session-out score can test (recorded in 2+ sessions).
            "multi_session_labels": sorted(k for k, n in samples.groupby("target").session_id.nunique().items()
                                           if n > 1),
        },
        "data_cleaning": cleaning,
        "scores": {n: {k: (None if v is None else round(float(v), 4)) for k, v in r.items() if k != "pred"}
                   for n, r in results.items()},
    }
    (MODEL_DIR / "model_meta.json").write_text(json.dumps(meta, indent=2))

    latest = sessions.iloc[-1]
    calib = {"source": f"training session {latest.session_id} ({latest.calibrated_at})",
             "hand": latest.hand,
             "open": [int(latest[f"open_f{i}"]) for i in range(1, 6)],
             "closed": [int(latest[f"closed_f{i}"]) for i in range(1, 6)]}
    calib_path = MODEL_DIR / "calibration.json"
    if not calib_path.exists():
        calib_path.write_text(json.dumps(calib, indent=2))

    write_report(meta, results, best, y, labels)
    print(f"Wrote {onnx_path.relative_to(ROOT)} ({onnx_path.stat().st_size / 1024:.0f} KB) and {REPORT.relative_to(ROOT)}")


def write_report(meta, results, best, y, labels):
    td = meta["training_data"]
    lines = [
        "# Sign model report", "",
        f"Generated by `ml/train.py` on {meta['trained_at']}.", "",
        "## Training data", "",
        f"- {td['recordings']} recordings ({td['windows']} windows after cropping), "
        f"{len(td['participants'])} participant(s), {td['sessions']} session(s), hands: {', '.join(meta['hands'])}",
        "- Recordings per label: " + ", ".join(f"{k} {v}" for k, v in td["per_label"].items()), "",
        "## Data cleaning", "",
        f"Recordings dropped because the motion sensor dropped out (accelerometer ~0 in more than "
        f"{IMU_DEAD_SHARE:.0%} of packets, or accel/gyro frozen in more than {IMU_FROZEN_SHARE:.0%}): "
        f"**{len(meta['data_cleaning']['dropped_imu_dropout'])}**", "",
        *[f"- {d}" for d in meta["data_cleaning"]["dropped_imu_dropout"]], "",
        f"Recordings dropped because a flex sensor was disconnected (raw value exactly 0 in more than "
        f"{FINGER_DEAD_SHARE:.0%} of packets; a broken connection, not a bent finger): "
        f"**{len(meta['data_cleaning']['dropped_dead_finger'])}**", "",
        *[f"- {d}" for d in meta["data_cleaning"]["dropped_dead_finger"]], "",
        "Shorter drop-outs are kept; each 0 is replaced with that finger's last good reading "
        "(`fill_dropouts` in `features.py`, also used on the Pi).", "",
        "Sessions left out on purpose (raw files kept):", "",
        *([f"- {d}" for d in meta["data_cleaning"].get("excluded_sessions", [])] or ["- none"]), "",
        "Calibration values replaced because a sensor was faulty while calibrating:", "",
        *([f"- {f}" for f in meta["data_cleaning"]["calibration_fixes"]] or ["- none"]), "",
        f"Labels left out (fewer than {MIN_RECORDINGS_PER_LABEL} usable recordings after cleaning):", "",
        *([f"- {d}" for d in meta["data_cleaning"]["dropped_rare_labels"]] or ["- none"]), "",
        f"Trained as `{REST_LABEL}` (not signing): sign type \"none\" and the labels "
        + ", ".join(f"`{a}`" for a in meta["data_cleaning"]["rest_aliases"]) + ".", "",
        "## Model comparison", "",
        "Held-out = recordings the model never saw (all crops of a recording stay in one fold).", "",
        "Leave-one-session-out = train on the other sessions, test on an unseen one (like a fresh "
        "glove fitting). The model is chosen by this column.", "",
        f"**This column only covers labels recorded in more than one session: "
        f"{', '.join(td['multi_session_labels']) or 'none'}.** Every other label was recorded in a single "
        "session, so it can't be tested on an unseen one. Record each label in at least two sessions "
        "(ideally two people) for this score to mean something.", "",
        "| Model | Held-out windows | Held-out full recordings | Leave-one-session-out |",
        "|---|---|---|---|",
    ]
    for n, r in results.items():
        xs = "n/a" if r["cross_session"] is None else f"{r['cross_session']:.1%}"
        mark = " **(chosen)**" if n == best else ""
        lines.append(f"| {n}{mark} | {r['cv_windows']:.1%} | {r['cv_full']:.1%} | {xs} |")
    lines += ["", "## Live simulation on held-out recordings", "",
              "Each recording is streamed packet by packet through the Pi's recognizer (2.5 s window, "
              "a run every 250 ms, 3 agreeing runs in a row) by a model that never saw it. "
              "*Right* = exactly the right letter (REST: nothing). *Wrong* = a wrong letter, or any "
              "letter during REST. The threshold is the confidence below which a run counts as no sign.", "",
              f"Chosen: **{meta['min_probability']:.2f}**, the most right outputs with wrong at or below "
              f"{MAX_WRONG_RATE:.0%}.", "",
              "| Threshold | Right | Right + extra letter | Silent | Wrong |", "|---|---|---|---|---|"]
    for th, r in meta["threshold_tuning"].items():
        mark = " **(chosen)**" if float(th) == meta["min_probability"] else ""
        lines.append(f"| {th}{mark} | {r['correct']:.0%} | {r['correct + extra']:.0%} | "
                     f"{r['nothing']:.0%} | {r['wrong']:.0%} |")
    cm = confusion_matrix(y, results[best]["pred"], labels=labels)
    lines += ["", f"## Confusion matrix ({best}, held-out windows)", "",
              "| true \\ predicted | " + " | ".join(labels) + " |",
              "|---" * (len(labels) + 1) + "|"]
    lines += [f"| {lab} | " + " | ".join(map(str, row)) + " |" for lab, row in zip(labels, cm)]
    lines += ["", "## Caveats", "",
              "- The model can only output the labels above. Anything else the wearer does is forced "
              "into one of them unless its probability is below `min_probability`.",
              f"- No `{REST_LABEL}` (sign type \"none\") recordings yet, so the model has not learned what "
              "\"not signing\" looks like." if REST_LABEL not in labels else
              f"- `{REST_LABEL}` recordings teach the model what \"not signing\" looks like.",
              "- Scores from one participant say little about a new wearer. Collect from more people.", ""]
    REPORT.write_text("\n".join(lines))


if __name__ == "__main__":
    main()

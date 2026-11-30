# Sign model (training)

Trains a classifier on the glove recordings in `data_collected/`. The current model is also copied to the Raspberry Pi folder (`RaspPi/rasppi-test/models/`). See `report documentation/pi-model-deployment.md` for deploying.

```
data_collected/raw/*.csv ──prepare_data.py──► data_collected/processed/
                                                    │
                                                train.py
                                                    ▼
                          ml/models/sign_model.onnx  + model_meta.json
                                                    │
                          ml/sign_model.py  (live recognizer, copied to RaspPi/rasppi-test/)
```

## Run

On a laptop (Python 3.10+):

```sh
pip install -r ml/requirements.txt
python ml/prepare_data.py   # merge + dedupe raw exports
python ml/train.py          # clean, train, compare models, tune threshold, export ONNX, write ml/report.md
python ml/replay.py         # stream the recordings through the exported model like the Pi
```

The repo ignores all `.onnx` files, so the model is committed with `git add -f ml/models/sign_model.onnx`.

## How it works

- **Windows.** The Pi looks at the last **2.5 s** of packets. In training, every recording is used whole plus 8 random crops, so the model copes with the window not lining up exactly with a sign.
- **Features** (35 per window) come from `ml/features.py`, the same file the live recognizer uses, so training and live features can't drift apart:
  - finger bend (0–1, from the wearer's calibration): mean, std, min, max per finger
  - gravity direction (hand orientation)
  - gyro energy, peak, per-axis RMS, degrees turned per axis, direction reversals
  - acceleration jitter

  The magnetometer is left out because it changes with the direction the wearer faces.
- **Models compared:** logistic regression, random forest, k-nearest-neighbours, each scored two ways:
  - held-out recordings (every crop of a recording stays in the same fold)
  - **leave-one-session-out**: train on other sessions, test on an unseen one. This is what a fresh glove fitting looks like, and it picks the model.
- **Data cleaning:** recordings with a motion-sensor dropout or a disconnected flex sensor are skipped, a faulty calibration is corrected, `HAND STILL` trains as `REST`, and labels with fewer than 3 usable recordings are left out. Everything is listed in `report.md`. See `report documentation/data-quality-and-cleaning.md`.
- **Confidence threshold:** chosen by streaming held-out recordings through the live recognizer (`live_sim.py`, which reuses `SignRecognizer`'s rules) and picking the most right outputs with at most 5% wrong. It is a per-run vote share, not the accuracy.
- **Export:** ONNX, run with `onnxruntime`, which is already on the Pi for Piper TTS. No scikit-learn on the Pi.

## Current result

See `report.md`. As of 2026-11-29: **random forest** on 155 cleaned recordings, **27 labels** (A–Y without R, I LOVE YOU, J, Z, REST). 95.4 % on held-out recordings. In the live simulation on held-out recordings it outputs the right letter 85 % of the time at the chosen threshold of **0.20** (1 % wrong). Leave-one-session-out (13.7 %) only covers J and Z, because every other letter was recorded in a single session. Weakest letters: E, D, O, A. See `report documentation/model-retraining-2026-11-29.md`.

## Running it on the Pi

Copy `features.py`, `sign_model.py` and `models/` to the Pi and feed each BLE packet to `SignRecognizer.push()` in `main.py`. The Pi only needs numpy and onnxruntime, both already installed for Piper. Each wearer needs a calibration (open hand + fist) saved as `models/calibration.json`.

`SignRecognizer` emits a letter once 3 predictions in a row (≈0.75 s) agree with probability ≥ `min_probability` (0.20 now, chosen by `train.py`), and won't repeat it until the hand does something else. If a J is started from a held I, you may see `I` and then `J`.

The default `calibration.json` is participant 2's latest session.

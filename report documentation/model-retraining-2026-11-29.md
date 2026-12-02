# Retraining the Sign Model: 27 Labels

*Bridge, CEG4913. Notes for the final report. Status as of 2026-11-29.*

This document covers retraining the model on the new data (2026-11-27 recordings), the results, how the confidence threshold is now chosen, and how each letter performs. For the data cleaning that came first, see `data-quality-and-cleaning.md`. For the earlier I/J/Z model, see `ml-sign-model-approach.md`.

> **Status:** the new model is committed in `ml/models/` (commit `ebe013e`) and copied to `RaspPi/rasppi-test/models/` with the tuned threshold of 0.20. It has been checked on a laptop with a simulated glove, **not yet on the Pi with the real glove**.

---

## 1. Process

Same steps as before, on the laptop:

```sh
python ml/prepare_data.py   # raw exports → data_collected/processed/
python ml/train.py          # clean, train, compare, tune threshold, export, write report.md
python ml/replay.py         # stream recordings through the exported model like the Pi
```

| Step | Result |
|---|---|
| Processing | 189 recordings, 5 sessions. Output identical to the processed files pushed with the data, so they match the raw exports. |
| Cleaning | 33 recordings dropped, 1 calibration fixed, HAND STILL → REST, YES and R left out (details in `data-quality-and-cleaning.md`) |
| Training data | **155 recordings → 1,395 windows** (each recording whole plus 8 random crops), 35 features |
| Labels (27) | A B C D E F G H I K L M N O P Q S T U V W X Y (no R), I LOVE YOU, J, Z, REST |

---

## 2. Model comparison

| Model | Held-out windows | Held-out full recordings | Leave-one-session-out |
|---|---|---|---|
| Logistic regression | 94.1% | 93.5% | 0.0% |
| **Random forest (chosen)** | **95.4%** | **94.8%** | 13.7% |
| k-nearest neighbours (k=3) | 94.2% | 93.5% | 0.0% |

**Held-out** = recordings the model never saw, from the same sessions (every crop of a recording stays in one fold).

**Leave-one-session-out is almost meaningless with this data.** After cleaning, every letter A–Y comes from one session (aidan, 2026-11-27). Only **J and Z** were recorded in more than one session, so this column only tests a handful of J and Z windows. The report now states which labels it covers. It will only mean something once each letter is recorded in at least two sessions, ideally by two people.

The random forest is chosen on both columns. The exported model is 943 KB (the I/J/Z model was 40 KB).

### Most common confusions (held-out windows)

| True → predicted | Windows |
|---|---|
| Z → J | 9 of 81 |
| M → E | 9 of 45 |
| J → S | 9 of 162 |
| H → K | 9 of 45 |
| E → M | 7 of 45 |
| X → T | 6 of 54 |
| W → V | 6 of 45 |
| S → A | 6 of 54 |

These are pairs that look alike to the glove: M/E/S/A are closed-hand shapes that differ mainly in thumb position; H/K and W/V differ in finger spread or orientation.

---

## 3. The confidence threshold problem

The Pi only outputs a letter when the model is at least `min_probability` confident (and 3 runs in a row agree). This was **0.6**, chosen when the model had only 3 letters.

With 27 labels, the model spreads its confidence across look-alike letters. On whole recordings it picks the right label every time, but:

| | Median confidence |
|---|---|
| Moving signs (J, Z, I LOVE YOU) | 99% |
| Static letters overall | 73% |
| O, E, D, A, M | 46–54% (below 0.6, so the Pi stays silent) |

With 0.6, the first replay output nothing at all for A, B, C, D, E, G, M, O, U and V.

---

## 4. Choosing the threshold from held-out data

`ml/train.py` now picks the threshold itself (function `tune_threshold`):

1. Split the recordings into folds. For each fold, train on the other recordings.
2. Stream each held-out recording packet by packet through the Pi's recognizer logic (new `ml/live_sim.py`, which reuses `SignRecognizer`'s window, 250 ms stride and 3-in-a-row rule), with 1.5 s of still hand before it.
3. Record the model's guesses once, then replay them at each candidate threshold.
4. Score each recording: **right** (exactly the right letter; for REST, nothing), **silent** (nothing), **wrong** (a wrong letter, or any letter during REST).
5. Pick the threshold with the most right outputs while wrong stays at or below **5%**.

| Threshold | Right | Silent | Wrong |
|---|---|---|---|
| **0.20 (chosen)** | **85%** | 14% | 1% |
| 0.25 | 82% | 18% | 0% |
| 0.30 | 75% | 25% | 0% |
| 0.35 | 65% | 35% | 0% |
| 0.40 | 59% | 41% | 0% |
| 0.50 | 50% | 50% | 0% |
| 0.60 (old) | 34% | 66% | 0% |
| 0.70 | 26% | 74% | 0% |

When the model fails, it almost always stays silent rather than saying a wrong letter.

### Caveats about 0.20

- **It is the lowest value tried**, so the tuning would keep going lower. Nothing in the data penalizes it.
- **"Wrong" is only measured on 6 REST recordings of a still hand.** Real use includes moving between letters and ordinary hand movement. None of that is recorded, so false alarms from it are not measured. With 27 labels, 0.2 only means the top guess has at least 20%.
- **Held-out is still the same person and session.** A new wearer will be less confident.

**Recommendation:** use **0.3** for the first Pi test, then adjust using the Pi's debug output. Record "between signs" movement (sign type `none`) so the tuning can measure false alarms properly.

---

## 5. Results per letter (held-out, live simulation)

| Letter | Usable recordings | Right at 0.3 | Right at 0.2 |
|---|---|---|---|
| **E** | 5 | **0%** | 0% |
| **D** | 5 | **0%** | 40% |
| **O** | 5 | 20% | 60% |
| **A** | 4 | 25% | 50% |
| **B** | 3 | 33% | 100% |
| **G** | 4 | 50% | 100% |
| **V** | 6 | 50% | 67% |
| **M** | 5 | 60% | 60% |
| K | 6 | 67% | 67% |
| C | 4 | 75% | 75% |
| Z | 9 | 78% | 89% |
| H, N, U, W, Y | 5 each | 80% | 80–100% |
| S, X | 6 each | 83% | 83–100% |
| J | 18 | 94% | 94% |
| F, P, Q, T, I, L, I LOVE YOU, REST | 5–6 each | **100%** | 100% |

The only wrong outputs across all tests were **J instead of Z** and **J instead of S**. Every other failure was silence.

---

## 6. Replay check (exported model)

`ml/replay.py` was fixed so it scores what the model is meant to know:
- it uses the same cleaning as training (155 recordings, not all 189),
- REST counts as correct when nothing is output,
- it loads `ml/models/` exactly as the Pi does.

Result at threshold 0.20: **147 of 155 exactly right.** The 8 misses were all silent: A ×2, E ×3, M, S, and aidan's only J from 2026-11-06. No wrong letters.

These recordings were also used for training, so replay checks the pipeline end to end, not accuracy on new data. The held-out numbers in sections 4 and 5 are the honest ones.

---

## 7. Other changes to the training code

- **ONNX check tolerance.** After export, training checks the ONNX model gives the same results as scikit-learn. Labels matched in all 1,395 windows, but one probability differed by 0.004, because ONNX stores tree thresholds in 32-bit floats and a feature sat exactly on one. The probability tolerance was loosened from 0.0001 to 0.01; labels must still match exactly.
- **`model_meta.json`** now also stores the threshold tuning table, the data cleaning lists, and which labels were recorded in more than one session.

---

## 8. On the Pi

`sign_model.onnx` and `model_meta.json` were copied to `RaspPi/rasppi-test/models/` (`features.py`, `sign_model.py` and `calibration.json` were unchanged; `live_sim.py` is not needed on the Pi). On startup `main.py` prints all 27 labels.

**Simulated-glove check:** replaying a real J recording through `main.py` with a fake Bluetooth module, the model output **J**, but early: during the still lead-in, at only **25%** confidence, before the hook motion. I and J share a handshape, and at 0.20 that weak guess is enough. This is the risk described in section 4.

**To try 0.3 instead:** edit `"min_probability"` in `RaspPi/rasppi-test/models/model_meta.json`. No retraining is needed.

Still to do:
1. Run the real-glove test with the debug output (`pi-first-test-debugging.md`).
2. Update `pi-model-deployment.md` and `sign-recognition-on-pi.md`, which still describe the I/J/Z model and the 0.6 threshold.
3. The calibration problem (`pi-calibration-problem.md`) matters more now: 21 of 35 features use calibrated bends, and many new letters differ only by small bend differences.

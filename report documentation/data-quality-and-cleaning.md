# Data Quality: Sensor Faults and Cleaning

*Bridge, CEG4913. Notes for the final report. Status as of 2026-11-29.*

On 2026-11-27 the dataset grew from 47 to 189 recordings (a second participant, nearly the whole alphabet). Before retraining, every recording was checked for sensor faults. This document describes the faults found, how they were detected, how much data they affected, what the training code now does about them, and what was changed on the web app to stop them happening again.

---

## 1. The dataset as of 2026-11-29

| | |
|---|---|
| Recordings | **189** (12,913 sensor packets) |
| Participants | 2: participant 2, and aidan |
| Hand | left only |
| Labels | A–Y and Z, plus HAND STILL, I LOVE YOU, YES |

| Session | Who | Date | Contents |
|---|---|---|---|
| `071f3155` | participant 2 | 2026-10-24 | I ×10, J ×10, Z ×10 |
| `3c43e0a7` | aidan | 2026-11-06 | J ×1 |
| `0e7cb8a6` | participant 2 | 2026-11-13 | J ×9, Z ×8 |
| `f58c92fe` | aidan | 2026-11-27 16:21 | A ×5, B ×5 |
| `73748e5a` | aidan | 2026-11-27 16:40 | C–Y (except J), I ×7, HAND STILL ×6, I LOVE YOU ×6, YES ×1 |

---

## 2. Fault 1: the motion sensor dropped out

**What happens:** the ICM-20948 motion sensor stops reporting partway through a recording. The accelerometer reads about 0 (normally it reads about 1000 mg from gravity alone), or every accelerometer and gyroscope value freezes.

**Why it matters:** 14 of the model's 35 features come from the motion sensor (hand tilt, rotation, back-and-forth motion). With the sensor dead, these describe a hand that is perfectly still and pointing nowhere. Training on that would teach the model nonsense.

**Detection rule** (`ml/train.py`): a recording is dropped if the accelerometer magnitude is below 50 mg in more than 20% of its packets, or all six accelerometer/gyroscope values stop changing in more than half of them.

**Affected: 9 recordings**: B ×2, C, G, H, I ×2, J, R.

---

## 3. Fault 2: a flex sensor reads 0

### What it looks like

A working flex sensor gives a raw value of roughly 300–1800 that falls smoothly as the finger bends (a full bend is about 300–500 on this glove). In some recordings the value **jumps to exactly 0**.

### Why it happens: an open circuit, not a bent finger

Each flex sensor sits in a voltage divider with a fixed resistor, read by the ESP32's ADC. If the connection to the sensor breaks anywhere, the pin is pulled to ground and reads exactly 0.

The data shows it is a broken connection, not the sensor reaching the bottom of its range:

| | Middle (`071f3155`) | Ring (`071f3155`) | Pinky (11-27 sessions) |
|---|---|---|---|
| Rows reading 0 | 604 | 990 | 412 |
| Value just before it drops to 0 | 0 for the whole session | ~907 (525–1115) | ~1010 (808–1502) |
| Lowest non-zero reading ever | 499 | 295 | 496 |
| Readings between 1 and 150 | none | none | none |

- **The value jumps; it never slides down to 0.** It goes from about 900–1000 (only partly bent) straight to 0, without passing through low values.
- **It happens when the finger bends.** Bending strains the joint where the wire meets the sensor; a cracked solder joint or loose connector opens under strain.
- **Each fault stays within one session's date.** It comes and goes as the glove is handled and refitted, which points to a mechanical connection.
- **Middle finger, 2026-10-24:** 0 for every packet of every recording, so the sensor was fully disconnected that day.
- **Pinky, 2026-11-27:** the firmware moved the pinky to pin D2 (the other fingers use A0–A3) to avoid Bluetooth noise on ADC2. That rewiring is the first place to check.

### How much data was affected

| | Count | Share |
|---|---|---|
| Packets with at least one finger reading 0 | 2,006 of 12,913 | 15.5% |
| Recordings with any zero packets | 42 of 189 | 22% |
| Recordings where a finger is 0 for more than half the take | 26 | 14% |

### Concrete example: G, rep 2 (aidan, 2026-11-27)

In G the pinky is partly bent (about 55–75%). Around packet 35 of 60:

```
raw:   1140  1141  1151  1166  1165  1163  1171  1167 │   0    0    0    0    0    0 ...
bend:   65%   65%   64%   62%   62%   62%   61%   62% │ 100% 100% 100% 100% 100% 100%
                                                      └ connection breaks
```

The finger held steady at about 62%, then jumped to "fully bent" within 25 ms, which no real finger does. The model's pinky features for this G:

| | Mean | Std | Min | Max |
|---|---|---|---|---|
| G rep 1 | 67% | 16% | 31% | 78% |
| **G rep 2 (faulty)** | 65% | **34%** | 14% | **100%** |
| G rep 3 | 63% | 10% | 31% | 72% |
| G rep 4 | 52% | 10% | 36% | 64% |
| G rep 5 | 58% | 2% | 48% | 61% |

A 0 reading is clipped to 100% bent, so the drop-out turns a partly bent finger into a fully bent one. Bends between about 60% and 100% are lost, which matters most for letters with half-bent fingers (C, E, O).

**R is worse:** the pinky reads 0 for the whole take in all of aidan's R recordings. The model would learn "R = pinky exactly 100% with zero wobble", which a working glove never produces. If the fault happened live on the Pi, any letter with a dropping pinky would look like R.

**Detection rule** (`ml/train.py`): a recording is dropped if any finger reads exactly 0 in more than 50% of its packets. Shorter drop-outs are kept, and their 0 still counts as fully bent.

**Affected: 24 recordings**: participant 2's I ×9 (middle) and J ×1 + Z ×9 (ring), and aidan's R ×4 and A ×1 (pinky).

---

## 4. Fault 3: a calibration recorded during a fault

Session `f58c92fe` (aidan's A and B) was calibrated while the pinky was reading 0:

| | Thumb | Index | Middle | Ring | Pinky |
|---|---|---|---|---|---|
| Open | 1472 | 1356 | 1665 | 1446 | 1724 |
| Fist | 800 | 470 | 561 | 313 | **0** ← fault |

The pinky's scale ran from 1724 down to 0 instead of to a real fist value, so **every pinky bend in the session came out too low**, including packets where the sensor worked. The web app's saved bend %s show it:

| Median bend | Thumb | Index | Middle | Ring | Pinky |
|---|---|---|---|---|---|
| **A** (fist, thumb beside it) | 25% | 92% | 95% | 93% | **52%** (should be ~90%+, like the other curled fingers) |
| **B** (flat hand, thumb across) | 99% | 1% | 9% | 0% | 0% |

These are the only A and B recordings in the dataset, so dropping the session would remove A and B entirely.

**Fix** (`ml/train.py`, `CALIBRATION_FIXES`): the pinky's fist value is replaced with **817**, the value from aidan's next session (`73748e5a`), calibrated 19 minutes later with the same glove fitting. With it, A's pinky comes out at about 98% bent, matching the other curled fingers. The data files are not edited; the fix is applied at training time and listed in `ml/report.md`.

---

## 5. A second check: calibrated bend %

The raw-0 check finds broken readings. A second check uses the bend % the web app saves with every packet (`pct_f1`–`pct_f5`, computed with that session's calibration). A value pinned at exactly **0% or 100%** means the raw reading went past the calibrated open or fist value and was clipped.

Share of packets clipped (at 0% / at 100%):

| Session | Who | Thumb | Index | Middle | Ring | Pinky |
|---|---|---|---|---|---|---|
| `071f3155` | participant 2, 10-24 | 0 / 47% | 15 / 61% | 0 / **100%** | 0 / 68% | 16 / 38% |
| `0e7cb8a6` | participant 2, 11-13 | 0 / 2% | 0 / 2% | 0 / 46% | 0 / 3% | 0 / 0% |
| `3c43e0a7` | aidan, 11-06 | 0 / 24% | 0 / 0% | 0 / 54% | 0 / 17% | 0 / 0% |
| `73748e5a` | aidan, 11-27 | 19 / 1% | 16 / 0% | 0 / 0% | 0 / 8% | 0 / 4% |
| `f58c92fe` | aidan, 11-27 | 1 / 23% | 22 / 0% | 4 / 1% | 27 / 2% | 28 / 14% |

- Some clipping at 100% is normal: a sign can bend a finger further than the calibration fist did.
- **`071f3155` is the worst:** the middle finger is at 100% in every packet (the dead sensor), and every finger clips heavily, so that calibration fit the recordings poorly.
- **The 11-27 sessions clip at 0%:** fingers read straighter than the calibrated open hand, so the sensors likely shifted after calibration, or the hand wasn't fully open while calibrating.
- **`0e7cb8a6` is clean.** It is the calibration currently used on the Pi.

This check is not yet automated; it was used to diagnose the faults above.

---

## 6. What training now does

`ml/train.py` cleans the data automatically on every run and lists everything in a **Data cleaning** section of `ml/report.md`:

| Step | Effect on today's data |
|---|---|
| Drop motion-sensor dropouts | −9 recordings |
| Drop recordings with a disconnected finger (>50% zeros) | −24 recordings |
| Fix `f58c92fe`'s pinky fist value | 0 → 817 |
| Train `HAND STILL` as REST (not signing) | 6 recordings become REST |
| Leave out labels with fewer than 3 usable recordings | YES (1 usable), R (0 usable) removed |
| **Result** | **155 recordings, 27 labels** |

The raw and processed data in `data_collected/` are never modified. Training only decides what to use, so the decisions can be revisited.

### Effect on individual letters

| Letter | Recorded | Usable | Lost to |
|---|---|---|---|
| R | 5 | **0** | dead pinky ×4, motion dropout ×1 |
| I | 17 | 6 | all 10 of participant 2's (dead middle ×9, dropout ×1), 1 of aidan's (dropout) |
| Z | 18 | 9 | dead ring ×9 (participant 2, 10-24) |
| B | 5 | 3 | motion dropout ×2 |
| A | 5 | 4 | dead pinky ×1; the other 4 still have short pinky drop-outs |
| C, G, H | 5–6 | 4–5 | motion dropout ×1 each |

---

## 7. Preventing it: Collect page warnings

The web app's Collect page now flags a finger reading 0 (commit `d9f078b`):

| Where | What happens |
|---|---|
| **Live readings** | A finger reading 0 shows **"raw 0: sensor disconnected"** in red, before anything is recorded |
| **Calibration** | If any finger reads 0 during the open-hand or fist step, **the session does not start**, and the message names the finger to check. This prevents another `f58c92fe`. |
| **After each take** | A red notice names the finger and says to delete that take (letter and rep given) and record it again. The sample list also tags the take, e.g. "Pinky read 0". |

The Glove page's calibration (used before translating) does not have this check yet.

---

## 8. Hardware recommendations

The software can only detect these faults. The cause is in the glove:

1. Check the solder joints and connectors on the **pinky (D2)**, **middle (A2)** and **ring (A3)** sensors.
2. Add strain relief (tape or heat-shrink) where each wire leaves its sensor, so bending doesn't pull on the joint.
3. Quick test: watch the raw values on the Collect page while slowly bending each finger. A good sensor falls smoothly to about 300–500; a faulty one jumps to 0.
4. Check the motion sensor's connection (SDA/SCL on A4/A5), since it dropped out in 9 recordings.

The same faults would affect live recognition on the Pi, so they should be fixed before the next data collection.

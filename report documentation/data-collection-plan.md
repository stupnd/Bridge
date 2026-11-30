# What to Record Next

*Bridge, CEG4913. Notes for the final report. Status as of 2026-11-29.*

This document lists which letters need more recordings, based on the data cleaning (`data-quality-and-cleaning.md`) and the retraining results (`model-retraining-2026-11-29.md`), and how to record them so they are usable.

---

## 1. Fix the glove first

33 of 189 recordings were lost to sensor faults: flex sensors reading 0 (loose connections on the pinky D2, middle A2 and ring A3 sensors) and the motion sensor dropping out. Recording more before fixing the wiring will lose more takes. See section 8 of `data-quality-and-cleaning.md`.

---

## 2. Priority list

### Priority 1: not in the model at all

| Label | Recorded | Usable | Why | Record |
|---|---|---|---|---|
| **R** | 5 | **0** | dead pinky ×4, motion dropout ×1 | 8–10 takes, after fixing the pinky |
| **YES** | 1 | 1 | below the 3-recording minimum | 8–10 takes, sign type **moving** |

### Priority 2: in the model, but weak

Held-out live simulation (a model that never saw the recording, streamed like on the Pi):

| Letter | Usable | Right at threshold 0.3 | Notes |
|---|---|---|---|
| **E** | 5 | **0 of 5** | confused with M |
| **D** | 5 | **0 of 5** | |
| **O** | 5 | 1 of 5 | |
| **A** | 4 | 1 of 4 | all 4 have pinky drop-outs and a fixed calibration |
| **B** | 3 | 1 of 3 | only 3 usable |
| **G** | 4 | 2 of 4 | one take has a pinky drop-out |
| **V** | 6 | 3 of 6 | confused with W |
| **M** | 5 | 3 of 5 | confused with E |

Aim for **8–10 clean takes each**. E, D, O, A, M and S are closed-hand shapes that differ mainly by thumb position and small bend differences, which is exactly where the sensor faults did damage.

### Priority 3: only one person

Every letter except J was recorded by **one person in one session**. A new wearer is the biggest unknown, and the "unseen session" score can't be measured at all.

| Letters | Who has them | Need |
|---|---|---|
| A–Y (except J), I LOVE YOU, REST | aidan only (2026-11-27) | a second person, or aidan in a second session |
| **I** | aidan only | participant 2's 10 were all dropped (dead middle finger) |
| **Z** | participant 2 only | aidan or someone new; 9 of participant 2's were dropped (dead ring finger) |
| J | participant 2 and aidan | already the best covered (18 usable, 2 people) |

### Priority 4: "not signing"

| What | Why |
|---|---|
| **Between-signs movement**, sign type `none` | Move the hand naturally from one letter to the next, and do ordinary non-sign movements. Right now REST is only a still hand, so false alarms while moving can't be measured and the confidence threshold has to be guessed (0.2 vs 0.3). |
| **HAND STILL as sign type `none`** | It was recorded as `static`. Training now maps it to REST, but `none` is the correct type. |

---

## 3. Targets

| | Target |
|---|---|
| Clean takes per letter | **8–10** |
| People per letter | **at least 2** |
| Sessions per letter | **at least 2** (so the unseen-session score covers it) |
| Hand | left for now; right hand needed if a second glove is used |

---

## 4. Recording checklist

1. Before starting a session, bend each finger slowly on the Collect page. Raw values should fall smoothly to about 300–500. A finger showing **"raw 0: sensor disconnected"** needs fixing first.
2. Start the session. If calibration reports a finger reading 0, the session won't start. Fix the connection and try again.
3. During calibration, open the hand fully and make a tight fist, so later signs don't clip at 0% or 100%.
4. Use the right sign type: `static` for held handshapes, `moving` for J, Z, YES, and `none` for not signing.
5. If a take gets the red "read 0" notice, use **Delete last sample** and record it again.
6. Export the CSVs and add them to `data_collected/raw/` (keep the old files), then retrain as described in `pi-model-deployment.md` section 7.

---

## 5. Letters that are already good

F, P, Q, T, I, L, I LOVE YOU, J and REST were recognized 94–100% of the time in the held-out simulation. They only need the second person from Priority 3.

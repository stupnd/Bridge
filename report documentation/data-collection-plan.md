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

Aim for **8–10 clean takes each**. E, D, O, A, M and S are closed-hand shapes that differ mainly by thumb position and small bend differences, which is exactly where the sensor faults did damage. Most of these were also recorded while the hand was still moving into the shape (section 4), so re-record them **already in position**.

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

## 4. How to perform each take

### Static letters: be in position before recording starts

1. Form the handshape **during the 3-second countdown**.
2. Hold it **still for the whole window**. Don't relax until the progress bar finishes.
3. Relax the hand between takes, and form the shape again during the next countdown, so each take has natural variation.

### Moving letters (J, Z, YES): start in the starting shape

1. Be in the **starting handshape** before recording begins (for J, the I shape).
2. Start the motion **shortly after** recording begins and **finish before the window ends**, then hold the end shape briefly.

### Transitions: record them separately as "not signing"

Record moving from one letter to another (e.g. A to B without holding either), and ordinary non-sign hand movement, with sign type **`none`**. This is how the model learns what is *not* a sign, and it lets `train.py` measure false alarms when choosing the confidence threshold.

### Why: evidence from the current data

Each static recording's first fifth was compared with its middle. A large bend change (more than 25 points on any finger) means the hand was still moving into position after recording began.

| Letter | Takes that started before the hand was in position |
|---|---|
| E | **5 of 5** |
| D | **5 of 5** |
| A | **4 of 4** |
| B | **3 of 3** |
| G | 3 of 4 |
| C | 3 of 4 |
| V | 3 of 6 |
| F | 5 of 5 |
| M, O, S, W, Y | 1 each |
| Every other static letter | 0 |

In total, 36 of 128 static recordings started this way. They are mostly the **weakest letters** in the held-out test (E and D 0%, A 25%, B 33%, G and V 50%; see `model-retraining-2026-11-29.md`). The letters recorded already in position (I, L, P, Q, T and others) are among the strongest. F is the exception: its shape is distinctive enough to still work.

**Why it hurts:** the first part of the take labels the *transition* as the letter, which distorts the bend averages and ranges the model learns from. Training also cuts random shorter pieces out of each recording (at least 1 s for static letters), and some of those pieces are mostly transition, still labelled with the letter.

**Moving signs:** participant 2's J and Z recordings follow the pattern above (still, motion in the middle, still). aidan's J and I LOVE YOU have most of the motion at the very end of the window, so part of the motion may be cut off.

**On the Pi** the user does move into each sign, and the rolling 2.5 s window includes that. The model handles it better when it learns from clean examples of each letter plus separate "not signing" examples of the in-between movement, rather than transitions labelled as letters.

---

## 5. Recording checklist

1. **Use the left glove** (the only working one). The model is left-hand only.
2. Before starting a session, bend each finger slowly on the Collect page. Raw values should fall smoothly to about 300–500. A finger showing **"raw 0: sensor disconnected"** needs fixing first.
3. Start the session. If calibration reports a finger reading 0, the session won't start. Fix the connection and try again.
4. During calibration, open the hand fully and make a tight fist, so later signs don't clip at 0% or 100%.
5. Use the right sign type: `static` for held handshapes, `moving` for J, Z, YES, and `none` for not signing.
6. Perform each take as in section 4: static letters formed **during the countdown** and held still; moving letters started from the starting shape.
7. If a take gets the red "read 0" notice, or the hand wasn't in position in time, use **Delete last sample** and record it again. Use the Notes field for anything else odd.
8. Export the CSVs and add them to `data_collected/raw/` (keep the old files), then retrain as described in `pi-model-deployment.md` section 7.

---

## 6. Words to record (one hand)

Only the left glove works, so words must be **one-handed**. They should also suit **what the glove can sense**.

### What the glove can and can't tell apart

| It senses well | It senses weakly or not at all |
|---|---|
| **Handshape**: the 5 finger bends | **Where the hand is** on the body (chin vs forehead vs chest) |
| **Hand tilt**: which way gravity points | **Contact** (touching the face or chest) |
| **Rotation**: twists, nods, shakes, wags (gyroscope) | **Straight-line movement** without rotation, such as pushing the hand forward (only the accelerometer jitter feature picks this up) |
| **Finger movement during a sign** (bending, flicking) | Anything the other hand does |

The best words combine a **distinctive handshape with a twist, shake or finger movement**. Words that differ only by *where* they are signed should be avoided.

Descriptions below are of the common ASL form. **Check each against a reference (e.g. Lifeprint or Handspeak) or a fluent signer before recording**, so everyone signs it the same way.

### Tier 1: strong fit (distinct shape plus rotation or finger movement)

| Word | One-handed form | Why it suits the glove |
|---|---|---|
| **YES** | Fist nodding at the wrist | Wrist nod is clear on the gyroscope. Already started (1 take); needs 8+. |
| **NO** | Index and middle snap down onto the thumb | Finger movement shows in the flex sensors |
| **WHERE** | Index finger up, wagging side to side | Back-and-forth wag = gyro direction reversals |
| **BATHROOM** | T handshape, shaken side to side | Shake = gyro reversals |
| **DRINK** | C handshape tipped toward the mouth | The tipping is a rotation |
| **UNDERSTAND** | Fist near the forehead, index flicks up | Index finger movement |
| **NEED** | X handshape (bent index) bending down at the wrist | Wrist movement |
| **I LOVE YOU** | ILY handshape | Already recognized 100% in the held-out test |

### Tier 2: likely workable, needs testing

| Word | One-handed form | Risk |
|---|---|---|
| **SORRY** | Fist circling on the chest | Circular motion with little rotation; relies on handshape |
| **PLEASE** | Flat hand circling on the chest | Same motion as SORRY with a different handshape, so the pair tests whether the flex sensors alone can separate words |
| **THANK YOU** | Flat hand from the chin, forward and down | Mostly straight-line motion |
| **HELLO** | Flat hand saluting out from the forehead | Mostly straight-line motion |
| **WATER** | W handshape tapping the chin | Small taps; same handshape as the letter W |
| **EAT / FOOD** | Fingertips together, tapping the mouth | Small taps |

### Avoid for now

| Word(s) | Why |
|---|---|
| MOTHER / FATHER | Same handshape and motion; only chin vs forehead differs, which the glove can't sense |
| GOOD vs THANK YOU | Nearly the same motion from the chin; pick one (THANK YOU) |
| PHONE | Y handshape at the ear: same shape as the letter Y, only the tilt differs |
| HELP, MORE, WANT, STOP, NAME, FINISH, WAIT | Two-handed. Fingerspell them, or wait for a second glove. |

### Things to know

- **Words share handshapes with letters** (BATHROOM uses T, WATER uses W, SORRY a fist like S/A, THANK YOU and PLEASE a flat hand like B). The motion tells them apart, but like I→J the Pi may output the **letter first, then the word** if the hand holds the shape before moving. "Between signs" recordings (sign type `none`) help.
- **Record words as sign type `moving`**, performed as in section 4: start in the starting shape, motion in the middle of the window, then hold the end.
- **Same targets as letters:** 8–10 clean takes, at least 2 people, at least 2 sessions.
- **Start with Tier 1**, plus SORRY/PLEASE as a test pair. Add Tier 2 once a retrain shows how well words come through.
- **The model recognizes one sign at a time.** A sentence would come out on the Pi as separate words.

---

## 7. Letters that are already good

F, P, Q, T, I, L, I LOVE YOU, J and REST were recognized 94–100% of the time in the held-out simulation. They only need the second person from Priority 3.

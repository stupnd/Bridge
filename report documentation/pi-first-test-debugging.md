# First Pi Test: No Letters Output

*Bridge, CEG4913. Notes for the final report. Status as of 2026-11-29.*

This document records the first live test of the sign model on the Raspberry Pi, what was observed, what was ruled out, and the debug output added to find the cause. The model under test was the I/J/Z model from 2026-11-25 (see `pi-model-deployment.md`).

---

## 1. What happened

The Pi was loaded with `RaspPi/rasppi-test/` and `main.py` started. It printed:

```
Sign model loaded: ['I', 'J', 'Z']
Advertising as "Bridge-Body-Unit". Waiting for connections...
Connected to MyArduinoDevice
```

So the model loaded, the Pi's Bluetooth server started, and the glove connected. But **no `SIGN:` lines appeared** while signing.

---

## 2. What was ruled out

**The packet format.** The Pi decodes each 56-byte packet with `struct.unpack('<9f5i', data)`: 9 little-endian floats (acceleration, gyroscope, magnetometer), then 5 little-endian int32 flex values. The web app, which recorded the training data, decodes the same packet with `getFloat32(i * 4, true)` and `getInt32(36 + i * 4, true)`. Same layout, same units, no scaling on either side. So the model gets the same kind of numbers on the Pi as in training.

---

## 3. Remaining possible causes

With the per-packet print turned off, the Pi's output couldn't tell these apart:

1. **Packets aren't reaching the recognizer.** The glove is connected, but notifications aren't arriving or being processed.
2. **Packets arrive, but the model is never confident enough.** A letter needs ≥ 60% confidence (the threshold at the time), 3 runs in a row. Likely reasons:
   - **Calibration:** the Pi uses participant 2's fixed calibration (`pi-calibration-problem.md`), so another wearer's bends come out wrong.
   - **A different wearer** from the one person in the training data.
   - **The right hand:** the model only knows the left.
   - **Sensor faults:** a finger reading 0 (`data-quality-and-cleaning.md`).

---

## 4. Debug output added

`RaspPi/rasppi-test/main.py` now prints one status line per second (commit `7fe7c8d`, `DEBUG = True`):

```
[debug] 39.8 packets/s | raw [1404, 926, 569, 855, 1723] | bend 30% 63% 100% 60% 4% | guess I 62%
[debug] 39.9 packets/s | raw [1527, 921, 583, 0, 1711]   | bend 11% 64% 100% 100% 5% | guess J 55% (below 60%, ignored)
SIGN (MyArduinoDevice): J
```

| Field | Meaning |
|---|---|
| packets/s | How many glove packets arrived in the last second (should be about 40) |
| raw | The 5 raw flex values from the latest packet (thumb → pinky) |
| bend | The same values as 0–100% bends, using the Pi's calibration |
| guess | The model's current top label for the last 2.5 s and its confidence; "ignored" if below the threshold |

This was tested on a laptop by replacing the Bluetooth module with a fake glove that replays a real J recording. The example above is from that test (on Windows the rate shows about 31/s because of timer resolution; the Pi should show about 40).

### How to read it

| What you see | What it means |
|---|---|
| No `[debug]` lines at all | Packets aren't reaching the recognizer: a Bluetooth or glove problem |
| packets/s at 0 or far below 40 | Packets arriving too slowly or in bursts |
| raw values don't change when bending | Flex sensors not read properly |
| a raw value of 0 | That finger's sensor connection is open (`data-quality-and-cleaning.md`) |
| bend stuck near 0% or 100%, or not matching the hand | Calibration mismatch |
| guess is the right letter but always "ignored" | The model sees the sign but isn't confident: calibration, different wearer, or the threshold is too high for the model |
| guess is confident and right, but no `SIGN:` line | It isn't staying the same 3 runs in a row |

---

## 5. Status

- The debug run on the Pi has not been done yet.
- The Pi folder now has the 27-label model. The debug line shows the current threshold instead of a fixed "60%".
- The threshold has since been reconsidered: the 27-label model tunes it from held-out data (0.20 chosen; 0.3 recommended for a first test). See `model-retraining-2026-11-29.md`.
- Set `DEBUG = False` in `main.py` once live recognition works.

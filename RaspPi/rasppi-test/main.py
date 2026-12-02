import sys

if sys.platform == "win32":
    sys.coinit_flags = 0

import struct
import asyncio
import time
import numpy as np

from features import bend_from_raw
import modules.bluetooth as ble
from sign_model import SignRecognizer

# tts.wait_for_audio_device("hw:0,0")
# tts.play("Testing 1, 2, 3")

# GLOVE_NAME in ESP32/esp32/esp32.ino.
DEVICE_NAMES = ["BridgeGlove"]

# Sign model (loads models/ next to this file). Uses models/calibration.json,
# which is participant 2's calibration until the UI sends one over.
recognizer = SignRecognizer()
print(f"Sign model loaded: {recognizer.labels}")

# Debug: once a second, print packets/s, raw + calibrated finger bends, and the
# model's current guess with its confidence. Set to False once things work.
DEBUG = True
_debug = {"packets": 0, "since": time.monotonic()}

def debug_status(fingers):
    _debug["packets"] += 1
    now = time.monotonic()
    if now - _debug["since"] < 1.0:
        return
    rate = _debug["packets"] / (now - _debug["since"])
    _debug.update(packets=0, since=now)

    bends = bend_from_raw(fingers, recognizer.open, recognizer.closed)
    if len(recognizer.frames) >= recognizer.min_frames:
        label, prob = recognizer.predict(np.array(recognizer.frames))
        guess = f"{label} {prob:.0%}" + ("" if prob >= recognizer.min_probability else f" (below {recognizer.min_probability:.0%}, ignored)")
    else:
        guess = "window still filling"
    print(f"[debug] {rate:4.1f} packets/s | raw {list(fingers)} | "
          f"bend {' '.join(f'{b:.0%}' for b in bends)} | guess {guess}")

# Timing settings (s)
CONFIRM_DURATION = 1.00
RELEASE_DURATION = 0.25

# Data processing thread
async def process_hand_data():
    candidate = None
    candidate_since = 0

    last_emitted = None
    release_since = None

    while True:
        hand_name, data = await ble.data_queue.get()

        try:
            (
                accX, accY, accZ,
                gyrX, gyrY, gyrZ,
                magX, magY, magZ,
                f1, f2, f3, f4, f5
            ) = struct.unpack('<9f5i', data)

            prediction = recognizer.push(
                accX, accY, accZ,
                gyrX, gyrY, gyrZ,
                f1, f2, f3, f4, f5
            )

            if DEBUG:
                debug_status([f1, f2, f3, f4, f5])

            now = time.monotonic()

            # Debug actual recognizer output
            if prediction is not None:
                print(f"[recognition] Prediction: {prediction}")

            if prediction is None:
                candidate = None
                candidate_since = 0

                if last_emitted is not None:
                    if release_since is None:
                        release_since = now

                    elif now - release_since >= RELEASE_DURATION:
                        print("[recognition] Sign released")
                        last_emitted = None
                        release_since = None

                continue

            release_since = None

            # Start confirmation timer for a new sign
            if prediction != candidate:
                candidate = prediction
                candidate_since = now

                print(
                    f"[recognition] Candidate: {candidate}"
                )

                continue

            # Wait for stable recognition
            elapsed = now - candidate_since

            if elapsed < CONFIRM_DURATION:
                continue

            # Only emit once per sign
            if prediction == last_emitted:
                continue

            # Record emitted sign
            last_emitted = prediction

            print(
                f"[recognition] CONFIRMED: {prediction}"
            )

            # Bluetooth transmission
            try:
                await ble.transmitter.transmit_data(prediction)
                print(f"[BLE] Transmitted: {prediction}")

            except Exception as e:
                print(f"[BLE] Transmission failed: {e}")

            # Audio playback
            try:
                asyncio.create_task(
                    asyncio.to_thread(tts.play, str(prediction))
                )
                print(f"[TTS] Playback requested: {prediction}")

            except Exception as e:
                print(f"[TTS] Playback failed: {e}")

        except Exception as e:
            print(f"[PROCESSING ERROR] {e}")

        finally:
            ble.data_queue.task_done()


async def main():
    # Load TTS outside the BLE event-loop thread.
    # The import and model initialization happen in a worker thread.
    tts_module = await asyncio.to_thread(
        __import__, "modules.tts", fromlist=["play"]
    )

    # Make the module available to process_hand_data()
    global tts
    tts = tts_module

    await ble.transmitter.start()

    await asyncio.gather(
        ble.receive_data(DEVICE_NAMES[0]),
        process_hand_data()
    )

asyncio.run(main())
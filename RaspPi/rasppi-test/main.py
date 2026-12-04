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

# One per glove: GLOVE_SIDE in ESP32/esp32/esp32.ino sets each glove's name
# (left "BridgeGlove", right "BridgeGlove-R"). A glove that isn't on just keeps
# being scanned for; the other one still streams.
# The team has one glove, the left: add "BridgeGlove-R" here when a right glove exists
# (scanning for a glove that isn't there keeps the Bluetooth adapter busy).
DEVICE_NAMES = ["BridgeGlove"]
# The sign model is one-handed (the left-hand model): only this glove is fed to it.
DOMINANT_GLOVE = "BridgeGlove"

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

# Data processing thread
async def process_hand_data():
    while True:
        hand_name, data = await ble.data_queue.get()

        try:
            accX, accY, accZ, gyrX, gyrY, gyrZ, magX, magY, magZ, f1, f2, f3, f4, f5 = struct.unpack('<9f5i', data)

            # The model reads one hand; the other glove's packets aren't used yet.
            if hand_name != DOMINANT_GLOVE:
                continue

            # push() already confirms a sign: it returns it once, after 3 agreeing runs
            # ~0.25 s apart, and won't repeat it until the hand does something else.
            # It's None on every other packet, so a second confirm timer on top of it
            # was reset by the very next packet and never sent or spoke anything.
            sign = recognizer.push(accX, accY, accZ, gyrX, gyrY, gyrZ, f1, f2, f3, f4, f5)

            if DEBUG:
                debug_status([f1, f2, f3, f4, f5])

            if sign is None:
                continue

            print(f"[recognition] CONFIRMED: {sign}")

            # Bluetooth transmission (the web app's Display page)
            try:
                await ble.transmitter.transmit_data((data, sign))
                print(f"[BLE] Transmitted: {sign}")

            except Exception as e:
                print(f"[BLE] Transmission failed: {e}")

            # Audio playback
            try:
                asyncio.create_task(asyncio.to_thread(tts.play, str(sign)))
                print(f"[TTS] Playback requested: {sign}")

            except Exception as e:
                print(f"[TTS] Playback failed: {e}")

        except Exception as e:
            print(f"[PROCESSING ERROR] {e}")

        finally:
            ble.data_queue.task_done()

async def glove_connector(name):
    async def announce(name):
        await asyncio.to_thread(
            tts.play,
            f"{name}: Connected"
        )

    await ble.receive_data(name, on_connect=announce)

async def main():
    # Load TTS outside the BLE event-loop thread.
    # The import and model initialization happen in a worker thread.
    tts_module = await asyncio.to_thread(__import__, "modules.tts", fromlist=["play"])

    # Make the module available to process_hand_data()
    global tts
    tts = tts_module
    asyncio.create_task(asyncio.to_thread(tts.play, "Bridge Body: Online"))

    await ble.transmitter.start()

    await asyncio.gather(
        *(glove_connector(name) for name in DEVICE_NAMES),
        process_hand_data()
    )

asyncio.run(main())
import struct, asyncio, time
import numpy as np
from features import bend_from_raw

# import modules.tts as tts
import modules.bluetooth as ble
from sign_model import SignRecognizer

# tts.wait_for_audio_device("hw:0,0")
# tts.play("Testing 1, 2, 3")

# One per glove: GLOVE_HAND in ESP32/esp32/esp32.ino sets each glove's name.
# A glove that isn't on just keeps being scanned for; the other one still streams.
DEVICE_NAMES = ["BridgeGlove-L", "BridgeGlove-R"]
# The sign model is one-handed: only the dominant hand's glove is fed to it.
DOMINANT_GLOVE = "BridgeGlove-R"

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

        accX, accY, accZ, gyrX, gyrY, gyrZ, magX, magY, magZ, f1, f2, f3, f4, f5 = struct.unpack('<9f5i', data)

        # Per-packet debug output (uncomment to see raw values; it buries the SIGN lines)
        # print(f"Packet received from {hand_name}:")
        # print(accX, accY, accZ, gyrX, gyrY, gyrZ, magX, magY, magZ, f1, f2, f3, f4, f5)

        # The model reads one hand; the other glove's packets aren't used yet.
        if hand_name != DOMINANT_GLOVE:
            ble.data_queue.task_done()
            continue

        # Feed data to model (it doesn't use the magnetometer)
        letter = recognizer.push(accX, accY, accZ, gyrX, gyrY, gyrZ, f1, f2, f3, f4, f5)
        if DEBUG:
            debug_status([f1, f2, f3, f4, f5])
        if letter:
            print(f"SIGN ({hand_name}): {letter}")

            # Transmit output
            # await ble.transmitter.transmit_data((letter, data))

        # Free the queue
        ble.data_queue.task_done()

async def main():
    # Start advertising, don't wait for a connection
    await ble.transmitter.start()

    # Start up service handlers for receiving data from the gloves and transmitting outputs over another channel
    await asyncio.gather(
        *(ble.receive_data(name) for name in DEVICE_NAMES),
        process_hand_data()
    )

asyncio.run(main())
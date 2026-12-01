import struct, asyncio

# import modules.tts as tts
import modules.bluetooth as ble

# tts.wait_for_audio_device("hw:0,0")
# tts.play("Testing 1, 2, 3")

# One per glove: GLOVE_HAND in ESP32/esp32/esp32.ino sets each glove's name.
# A glove that isn't on just keeps being scanned for; the other one still streams.
DEVICE_NAMES = ["BridgeGlove-L", "BridgeGlove-R"]

# Data processing thread
async def process_hand_data():
    while True:
        hand_name, data = await ble.data_queue.get()

        accX, accY, accZ, gyrX, gyrY, gyrZ, magX, magY, magZ, f1, f2, f3, f4, f5 = struct.unpack('<9f5i', data)

        print(f"Packet received from {hand_name}:")
        print(accX, accY, accZ, gyrX, gyrY, gyrZ, magX, magY, magZ, f1, f2, f3, f4, f5)

        # Do something with the data here

        # Free the queue
        ble.data_queue.task_done()

async def main():
    # Start up service handlers for receiving data from the gloves and transmitting outputs over another channel
    await asyncio.gather(
        *(ble.receive_data(name) for name in DEVICE_NAMES),
        process_hand_data()
    )

asyncio.run(main())
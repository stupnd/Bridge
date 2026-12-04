import sys, asyncio
from bleak import BleakScanner, BleakClient

if sys.platform.startswith("linux"):
    from bless import BlessServer, GATTCharacteristicProperties, GATTAttributePermissions
else:
    BlessServer = None

# Service UUID to subscribe to for receiving data from the hands
INPUT_SERVICE_UUID = "3104838b-5ed7-4e6c-ac03-7823dd9d4c7b"
INPUT_CHAR_UUID = "77283f94-81cf-4438-be8a-642fe725ccbd"

# Advertised service
OUTPUT_SERVICE_UUID = "A07498CA-AD5B-474E-940D-16F1FBE7E8CD"
OUTPUT_CHAR_UUID = "51FF12BB-3ED8-46E5-B4F9-D64E2FEC021B"
DEVICE_NAME = "Bridge-Body-Unit"

# Queue for receiving data
data_queue = asyncio.Queue()

# Makes a unique handler for every device
def get_handler(name):
    def handler(char, data):
        # Puts tagged data into the queue
        data_queue.put_nowait((name, data))
    return handler

# Discover and return a device by name
async def find_device(name):
    print(f"Searching for {name}...")
    while True:
        device = await BleakScanner.find_device_by_name(name)

        if device:
            print(f"Found {name}")
            return device

# Connect to a device by name and start receiving data in a queue
async def receive_data(name, on_connect=None):
    while True:
        try:
            device = await find_device(name)

            async with BleakClient(device) as client:
                print(f"Connected to {name}")
                if on_connect:
                    await on_connect(name)

                # Start the notify service
                await client.start_notify(INPUT_CHAR_UUID, get_handler(name))

                # Keep the connection alive until disconnected
                while client.is_connected:
                    await asyncio.sleep(1)

                print(f"Connection to {name} lost!")

        except asyncio.CancelledError:
            # Allow the task to shut down properly
            raise

        except Exception as e:
            print(f"Connection error with {name}: {e}")

        print(f"Restarting search for {name} in 2 seconds...")
        await asyncio.sleep(2)

class TransmissionHandler:
    def __init__(self, name, service_uuid, char_uuid):
        self.name = name
        self.service_uuid = service_uuid
        self.char_uuid = char_uuid

        self.server = None
        self.running = False

        self.monitor_task = None
        self.restart_task = None
        self.restart_lock = asyncio.Lock()

        self.was_connected = False

    async def start(self):
        if BlessServer is None:
            print(f"Non-Linux OS detected; skipping GATT advertising for {self.name}")
            return

        # Set up GATT service, starts advertising, and keeps the server alive
        self.running = True
        await self._start_server()

        self.monitor_task = asyncio.create_task(self.monitor_connections())

    async def _start_server(self):
        if not self.running:
            return

        print(f"Starting BLE server for {self.name}...")

        self.server = BlessServer(name=self.name, loop=asyncio.get_running_loop())
        await self.server.add_new_service(self.service_uuid)
        
        char_flags = (GATTCharacteristicProperties.read | GATTCharacteristicProperties.notify)
        permissions = GATTAttributePermissions.readable

        await self.server.add_new_characteristic(
            self.service_uuid,
            self.char_uuid,
            char_flags,
            None,
            permissions
        )

        await self.server.start()
        print(f"Advertising as \"{self.name}\". Waiting for connections...")

    async def monitor_connections(self):
        while self.running:
            try:
                if self.server is None:
                    await asyncio.sleep(1)
                    continue

                connected = await self.server.is_connected()
                advertising = await self.server.is_advertising()

                # Detect central disconnection
                if self.was_connected and not connected:
                    print("Central disconnected!")
                    self.schedule_restart()
                elif not connected and not advertising:
                    print("Advertising stopped unexpectedly!")
                    self.schedule_restart()

                self.was_connected = connected
            
            except asyncio.CancelledError:
                raise

            except Exception as e:
                print(f"BLE monitor error: {e}")

            await asyncio.sleep(1)

    def schedule_restart(self):
        if not self.running:
            return

        if self.restart_task is None or self.restart_task.done():
            self.restart_task = asyncio.create_task(self.restart())

    async def restart(self):
        async with self.restart_lock:
            if not self.running:
                return

            if self.server and self.server.is_connected():
                print("Central still connected; skipping restart")
                return

            print("Restarting BLE advertising...")

            try:
                if self.server:
                    await self.server.stop()
            
            except Exception as e:
                print(f"Error stopping BLE server: {e}")

            self.server = None
            self.was_connected = False

            await asyncio.sleep(1)

            while self.running:
                try:
                    await self._start_server()
                    print("BLE advertising successfully restarted!")

                except asyncio.CancelledError:
                    raise

                except Exception as e:
                    print(f"Error restarting BLE server: {e}")
                    await asyncio.sleep(3)

    async def stop(self):
        print("Stopping transmitter...")
        self.running = False

        for task in (self.monitor_task, self.restart_task):
            if task and not task.done():
                task.cancel()

        self.monitor_task = None
        self.restart_task = None

        if self.server:
            await self.server.stop()
            self.server = None

        print("Transmitter stopped.")

    async def transmit_data(self, data):
            if BlessServer is None:
                print(f"Cannot advertise Bluetooth; would transmit {data}")
                return
            if not self.server:
                return
            if not self.server.is_connected():
                return

            if isinstance(data, str):
                payload = bytearray(data.encode("utf-8"))
            elif isinstance(data, bytearray):
                payload = data
            elif isinstance(data, tuple) and len(data) == 2 and isinstance(data[0], bytearray) and isinstance(data[1], str):
                payload = data[0] + bytearray(data[1].encode("utf-8"))
            else:
                raise TypeError("data must be str, bytearray, or tuple(bytearray,str)")
    
            # Updates the characteristic and notifies any connected central device
            char = self.server.get_characteristic(self.char_uuid)
            char.value = payload
    
            # Push the new value to the subscribed clients
            self.server.update_value(self.service_uuid, self.char_uuid)

transmitter = TransmissionHandler(DEVICE_NAME, OUTPUT_SERVICE_UUID, OUTPUT_CHAR_UUID)
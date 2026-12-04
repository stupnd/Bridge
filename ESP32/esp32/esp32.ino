// Glove firmware: 5 flex sensors + ICM-20948 9-axis sensor, streamed over BLE.
// Requires the "ArduinoBLE" and "SparkFun 9DoF IMU Breakout - ICM 20948" libraries.

// Which glove this build is for: LEFT or RIGHT.
#define GLOVE_SIDE LEFT

// WIRING
//   flex sensors, LEFT glove  -> thumb A0, index A1, middle A2, ring A3, pinky A7
//   flex sensors, RIGHT glove -> thumb A0, index A1, middle A3, ring A2, pinky A7
//     (middle and ring are swapped on the right glove's board; the firmware remaps
//      them, so both gloves send fingers in the same packet order)
//   ICM-20948    -> SDA = A4, SCL = A5, VIN = 3.3V, GND = GND
// A0-A3 are on the ESP32-S3's ADC1. A7 is on ADC2, which can read noisy
// while the radio is on; if the pinky jumps around, move it back to D2 (ADC1).
//
// Bluetooth name: LEFT "BridgeGlove", RIGHT "BridgeGlove-R".
//
// Each BLE notification is 56 bytes, little-endian:
//   9 floats  accX..Z (mg), gyrX..Z (dps), magX..Z (uT)
//   5 int32   finger1..finger5 (raw analogRead)
// If the 9-axis sensor isn't found, its values are sent as 0 and the flex
// sensors keep working.

#include <ArduinoBLE.h>
#include <Wire.h>
#include "ICM_20948.h"

// Values for GLOVE_SIDE. Defined here, after the library headers, and removed again
// below so these short names can't clash with anything else.
#define LEFT 1
#define RIGHT 2

// Bluetooth name. The web app also finds the glove by its service; the Pi finds it by this name.
// Pins in packet order: thumb, index, middle, ring, pinky.
#if GLOVE_SIDE == LEFT
const char* GLOVE_NAME = "BridgeGlove";
const int FINGER_PINS[5] = {A0, A1, A2, A3, A7};
#elif GLOVE_SIDE == RIGHT
const char* GLOVE_NAME = "BridgeGlove-R";
const int FINGER_PINS[5] = {A0, A1, A3, A2, A7};
#else
#error "GLOVE_SIDE must be LEFT or RIGHT"
#endif

#undef LEFT
#undef RIGHT

const int SAMPLE_INTERVAL_MS = 20; // ~50 Hz — fast enough to catch quick hand movements

// Defined before any function: the Arduino IDE inserts function prototypes
// above the first function, and readSensors()/printSensors() need this type.
typedef union {
  struct __attribute__((packed)) {
    float accX, accY, accZ, gyrX, gyrY, gyrZ, magX, magY, magZ;
    int32_t finger1, finger2, finger3, finger4, finger5;
  };
  uint8_t bytes[sizeof(float)*9 + sizeof(int32_t)*5];
} SensorData;

// A working flex divider never reads near 0 (a full fist is ~450+). A 0 means the
// sensor's circuit is open: a cracked joint at the sensor's base or a cracked
// sensor, which on this glove opens while the finger is bent.
const int FLEX_OPEN_BELOW = 50;
// Short contact flickers are bridged with the finger's last good reading. If the
// circuit stays open longer than this, the glove sends the 0 so the app can flag it.
const unsigned long FLEX_HOLD_MS = 120;
const char* FINGER_NAMES[5] = {"thumb", "index", "middle", "ring", "pinky"};
int32_t lastGoodFlex[5] = {0, 0, 0, 0, 0};
unsigned long flexOpenSinceMs[5] = {0, 0, 0, 0, 0}; // 0 = reading normally
bool flexReportedOpen[5] = {false, false, false, false, false};

// One finger's reading, with short open-circuit flickers smoothed over.
int32_t readFlex(int i) {
  int32_t raw = analogRead(FINGER_PINS[i]);
  unsigned long now = millis();
  if (raw >= FLEX_OPEN_BELOW) {
    if (flexReportedOpen[i]) {
      Serial.print(FINGER_NAMES[i]);
      Serial.println(" flex sensor is reading again.");
    }
    flexOpenSinceMs[i] = 0;
    flexReportedOpen[i] = false;
    lastGoodFlex[i] = raw;
    return raw;
  }
  if (flexOpenSinceMs[i] == 0) flexOpenSinceMs[i] = now;
  if (lastGoodFlex[i] > 0 && now - flexOpenSinceMs[i] < FLEX_HOLD_MS) return lastGoodFlex[i];
  if (!flexReportedOpen[i]) {
    flexReportedOpen[i] = true;
    Serial.print(FINGER_NAMES[i]);
    Serial.println(" flex sensor lost contact (reads 0). Check the joint at the base of that sensor.");
  }
  return raw;
}

char* serviceUUID = "3104838b-5ed7-4e6c-ac03-7823dd9d4c7b";
char* characteristicUUID = "77283f94-81cf-4438-be8a-642fe725ccbd";

BLEService myService(serviceUUID);
BLECharacteristic myChar(characteristicUUID, BLERead | BLENotify, sizeof(SensorData));

ICM_20948_I2C myICM;
volatile bool imuOk = false; // written by imuTask (and setup), read anywhere
unsigned long lastImuAttemptMs = 0;
int imuFailures = 0;
const int MAX_IMU_FAILURES = 10; // ~0.1 s of failed reads on the IMU task
// How often to try reconnecting a missing 9-axis sensor. A failed attempt takes a
// couple of ms (the sensor doesn't answer its ID check), so retrying often barely
// delays the flex data. Only a jammed I2C bus is slow: up to 2 x 50 ms per attempt.
const unsigned long IMU_RETRY_MS = 500;

// Tries both possible addresses once: SparkFun breakouts default to AD0=1
// (0x69), most generic ones to AD0=0 (0x68). Doesn't block, so the flex
// sensors still stream if the 9-axis sensor is missing.
void tryConnectImu() {
  // Retries happen every IMU_RETRY_MS, so only say "not found" once per outage.
  static bool reportedMissing = false;
  lastImuAttemptMs = millis();
  for (uint8_t ad0 = 0; ad0 <= 1; ad0++) {
    myICM.begin(Wire, ad0);
    if (myICM.status == ICM_20948_Stat_Ok) {
      imuOk = true;
      imuFailures = 0;
      reportedMissing = false;
      Serial.print("ICM-20948 connected at AD0=");
      Serial.println(ad0);
      return;
    }
  }
  if (!reportedMissing) {
    reportedMissing = true;
    Serial.print("ICM-20948 not found (");
    Serial.print(myICM.statusString());
    Serial.print("), sending zeros. Retrying every ");
    Serial.print(IMU_RETRY_MS);
    Serial.println(" ms.");
  }
}

// ── 9-axis sensor task ──
// The sensor is read and reconnected on its own FreeRTOS task (core 0), never in the
// BLE loop. A loose wire can make I2C calls block for 50 ms each and a reconnect take
// far longer; on the loop that stalled every packet (the web page froze, and long
// stalls dropped the Bluetooth link). Now the loop always sends at 50 Hz and simply
// uses the newest sample, or zeros once no fresh sample has arrived for IMU_STALE_MS.
const unsigned long IMU_STALE_MS = 100;
const int IMU_PERIOD_MS = 10; // read at ~100 Hz so the 50 Hz loop always has a fresh sample
portMUX_TYPE imuLock = portMUX_INITIALIZER_UNLOCKED;
float imuLatest[9] = {0};
volatile unsigned long imuLatestMs = 0; // 0 = no sample yet

void imuTask(void*) {
  for (;;) {
    if (!imuOk) {
      if (millis() - lastImuAttemptMs > IMU_RETRY_MS) tryConnectImu();
      vTaskDelay(pdMS_TO_TICKS(20));
      continue;
    }
    // Read every time rather than waiting on dataReady(): that flag can stay
    // false forever after a bus glitch, which used to freeze the 9-axis at 0.
    myICM.getAGMT();
    if (myICM.status == ICM_20948_Stat_Ok) {
      imuFailures = 0;
      float v[9] = {myICM.accX(), myICM.accY(), myICM.accZ(), myICM.gyrX(), myICM.gyrY(), myICM.gyrZ(),
                    myICM.magX(), myICM.magY(), myICM.magZ()};
      portENTER_CRITICAL(&imuLock);
      memcpy(imuLatest, v, sizeof(v));
      imuLatestMs = millis();
      portEXIT_CRITICAL(&imuLock);
    } else if (++imuFailures >= MAX_IMU_FAILURES) {
      // Sensor stopped answering (usually a loose wire): reconnect on this task.
      imuOk = false;
      Serial.print("ICM-20948 stopped responding (");
      Serial.print(myICM.statusString());
      Serial.println("), reconnecting.");
    }
    vTaskDelay(pdMS_TO_TICKS(IMU_PERIOD_MS));
  }
}

void readSensors(SensorData &data) {
  float v[9];
  unsigned long at;
  portENTER_CRITICAL(&imuLock);
  memcpy(v, imuLatest, sizeof(v));
  at = imuLatestMs;
  portEXIT_CRITICAL(&imuLock);
  // No fresh sample (sensor missing or reconnecting): zeros, which the app reads as "IMU off".
  if (at == 0 || millis() - at > IMU_STALE_MS) memset(v, 0, sizeof(v));
  data.accX = v[0]; data.accY = v[1]; data.accZ = v[2];
  data.gyrX = v[3]; data.gyrY = v[4]; data.gyrZ = v[5];
  data.magX = v[6]; data.magY = v[7]; data.magZ = v[8];

  data.finger1 = readFlex(0);
  data.finger2 = readFlex(1);
  data.finger3 = readFlex(2);
  data.finger4 = readFlex(3);
  data.finger5 = readFlex(4);
}

// Prints one labeled line, e.g. "thumb:1234 index:... accX:12 ...".
// The "name:value" format also works in Tools > Serial Plotter.
void printSensors(const SensorData &data) {
  Serial.print("thumb:");  Serial.print(data.finger1);
  Serial.print(" index:"); Serial.print(data.finger2);
  Serial.print(" middle:"); Serial.print(data.finger3);
  Serial.print(" ring:");  Serial.print(data.finger4);
  Serial.print(" pinky:"); Serial.print(data.finger5);
  Serial.print(" accX:"); Serial.print(data.accX, 0);
  Serial.print(" accY:"); Serial.print(data.accY, 0);
  Serial.print(" accZ:"); Serial.print(data.accZ, 0);
  Serial.print(" gyrX:"); Serial.print(data.gyrX, 1);
  Serial.print(" gyrY:"); Serial.print(data.gyrY, 1);
  Serial.print(" gyrZ:"); Serial.print(data.gyrZ, 1);
  Serial.print(" magX:"); Serial.print(data.magX, 1);
  Serial.print(" magY:"); Serial.print(data.magY, 1);
  Serial.print(" magZ:"); Serial.println(data.magZ, 1);
}

void setup() {
  // Don't let opening/closing the Serial Monitor (DTR/RTS toggles or a
  // 1200-baud open) bounce the board into the ROM bootloader. IDE uploads
  // still work: they use DFU, which doesn't rely on this.
  Serial.enableReboot(false);
  Serial.begin(115200); // set the Serial Monitor to 115200 baud
  // The ESP32-S3's USB serial drops anything printed before the monitor
  // opens, so wait up to 3 s for it (doubles as sensor power-up time).
  unsigned long t0 = millis();
  while (!Serial && millis() - t0 < 3000) delay(10);
  delay(500);
  Serial.print("Glove firmware starting (");
  Serial.print(GLOVE_NAME);
  Serial.println(")...");

  Wire.begin();
  Wire.setClock(100000); // standard speed; more forgiving of long glove wires
  Wire.setTimeOut(50); // ms; don't hang forever if the bus locks up
  tryConnectImu();
  // Only this task touches Wire from here on (see imuTask).
  xTaskCreatePinnedToCore(imuTask, "imu", 8192, nullptr, 1, nullptr, 0);

  if (!BLE.begin()) Serial.println("BLE.begin() failed!");
  BLE.setLocalName(GLOVE_NAME);
  BLE.setDeviceName(GLOVE_NAME);
  // Ask for a 15-30 ms connection interval (units of 1.25 ms) so packets go
  // out as they're made instead of queuing. 15 ms is the floor macOS/iOS allow.
  BLE.setConnectionInterval(12, 24);
  BLE.setAdvertisedService(myService);
  myService.addCharacteristic(myChar);
  BLE.addService(myService);
  BLE.advertise();
  Serial.print("BLE advertising as ");
  Serial.println(GLOVE_NAME);
}

void loop() {
  SensorData data;
  readSensors(data);

  BLEDevice central = BLE.central();
  if (central) {
    Serial.print("Connected to central: ");
    Serial.println(central.address());
    int n = 0;
    while (central.connected()) {
      readSensors(data);
      myChar.writeValue(data.bytes, sizeof(data.bytes));
      // Printing every sample at 50 Hz floods the Serial Monitor; 5 lines/s is readable.
      if (++n % 10 == 0) printSensors(data);
      delay(SAMPLE_INTERVAL_MS);
    }
    Serial.print("Disconnected from central: ");
    Serial.println(central.address());
  } else {
    printSensors(data);
    delay(250);
  }
}

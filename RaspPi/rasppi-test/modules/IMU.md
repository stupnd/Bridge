# IMU module (ICM-20948 9-axis sensor)

`modules/imu.py` reads the ICM-20948 motion sensor wired directly to the Raspberry Pi over I2C.
Every call returns 9 values: acceleration, rotation speed and magnetic field on the X, Y and Z axes.

The values come back in the same order as the Arduino data unpacked in `modules/bluetooth.py`,
so the rest of the project can use either source the same way.

## Output

```python
from modules.imu import IMU

imu = IMU()
imu.calibrate_gyro()   # keep the sensor still for 2 seconds
accX, accY, accZ, gyrX, gyrY, gyrZ, magX, magY, magZ = imu.read()
```

| Values | Meaning | Unit | Sensor lying still |
|---|---|---|---|
| `accX, accY, accZ` | Acceleration (gravity + movement) | m/s² | about ±9.81 on the vertical axis, about 0 on the others |
| `gyrX, gyrY, gyrZ` | Rotation speed | degrees per second (dps) | about 0 |
| `magX, magY, magZ` | Magnetic field (compass) | microtesla (µT) | a few tens (Earth's field is about 50 µT) |

All three sensors use the same axis directions (the magnetometer's axes are flipped in code to match the others).

## Hardware

**Sensor:** ICM-20948 breakout board (accelerometer + gyroscope + AK09916 magnetometer), I2C address `0x68`.

**Wiring** (power the Pi off first):

| Sensor pin | Pi pin | Function |
|---|---|---|
| VCC / VIN | 1 | 3.3V |
| GND | 6 | Ground |
| SDA | 3 | GPIO 2, I2C data |
| SCL | 5 | GPIO 3, I2C clock |

```
          (edge of the board)
 pin 2    pin 4    pin 6
 [5V]     [5V]     [GND]  ...
 [3.3V]   [SDA]    [SCL]  ...
 pin 1    pin 3    pin 5
```

Use 3.3V, never 5V. Leave the other sensor pins unconnected.
If the board's AD0 pin is tied to 3.3V the address becomes `0x69`; change `ICM_ADDR` in `imu.py`.

## Setup on the Pi

1. Enable I2C: `dietpi-config` → Advanced Options → I2C state → On, then reboot.
   The Pi must be online for this step (it installs `i2c-tools`).
2. Check the sensor is seen:
   ```
   ls /dev/i2c-1
   i2cdetect -y 1        # should show 68
   ```
3. Install the Python dependency in the project venv:
   ```
   source /opt/payload-venv/bin/activate
   pip install smbus2
   ```
4. Run the live test:
   ```
   cd /opt/payload
   python modules/imu.py
   ```

## Settings

At the top of `imu.py`:

| Setting | Value | Why |
|---|---|---|
| `ACCEL_RANGE_G` | `4` (±4 g ≈ ±39 m/s²) | Fast hand flicks can exceed 2 g; values beyond the range get cut off |
| `GYRO_RANGE_DPS` | `1000` | Fast wrist twists easily exceed 250 dps |
| `FILTER` | `3` (about 50 Hz) | Keeps hand movements, removes faster electrical noise |

Allowed values: accel 2, 4, 8 or 16; gyro 250, 500, 1000 or 2000; filter 0 (least smoothing) to 6 (most).

**Gyro calibration:** every gyroscope reads slightly off 0 when still. `calibrate_gyro()` measures this offset
for 2 seconds and subtracts it from every later reading. Call it once at startup while the sensor is still.

**Sample rate:** the test loop prints 5 times per second for readability. When recording gestures,
read 50 to 100 times per second (`time.sleep(0.01)` to `time.sleep(0.02)` between reads).

## Known limitations

- **Magnetometer interference:** the speaker's magnet, the Pi and nearby wires distort the magnetometer.
  Mount the sensor as far from them as possible, and treat the magnetometer values as less reliable than the others.
- The magnetometer is not calibrated yet (no hard-iron / soft-iron correction).
- If the magnetometer doesn't respond, the module prints a warning and returns 0 for the three mag values;
  acceleration and rotation still work.

## Troubleshooting

| Message | Meaning / fix |
|---|---|
| `No such file or directory: '/dev/i2c-1'` | I2C is not enabled. Redo setup step 1 and reboot |
| `Remote I/O error` | Sensor not found: check the 4 wires, run `i2cdetect -y 1` |
| `Not an ICM-20948: WHO_AM_I = ...` | A different chip is connected, or the wrong address is set |
| `can't open file ... modules/imu.py` | Run it from `/opt/payload` (note the leading `/` in `cd /opt/payload`) |
| `apt` fails with `Temporary failure resolving` | The Pi has no internet; connect its Wi-Fi via `dietpi-config` → Network Options: Adapters → `wlan0` |
| `apt` fails with `certificate verify failed` | The Pi's clock is wrong; set it with `date -s "YYYY-MM-DD HH:MM:SS"` and retry |

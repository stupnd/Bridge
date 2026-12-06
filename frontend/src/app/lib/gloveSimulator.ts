/** Fake glove packets for testing and demos without Bluetooth (the Glove page's "Simulate glove"). */

// Like the real glove: a bent finger reads lower than a straight one.
export const OPEN_RAW = [1850, 1800, 1700, 1850, 1800];
export const CLOSED_RAW = [950, 800, 550, 600, 650];

function noise(amp: number): number {
  return (Math.random() * 2 - 1) * amp;
}

export function simulatedPacket(elapsedMs: number): { fingers: number[]; imu: number[] } {
  const s = elapsedMs / 1000;

  // Each finger slowly opens and closes (4 s period), slightly out of phase.
  const fingers = OPEN_RAW.map((open, i) => {
    const bend = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.25 * s + i * 0.6);
    return Math.round(open + (CLOSED_RAW[i] - open) * bend + noise(20));
  });

  // Hand held up, fingers up, palm toward the screen: gravity runs along the glove's finger
  // axis (DEFAULT_MOUNT in handPose.ts), with a slow, small sway the gyro agrees with.
  const sway = 0.06 * Math.sin(2 * Math.PI * 0.15 * s);
  const imu = [
    // accelerometer (mg)
    970 + noise(8),
    -150 + 1000 * sway + noise(8),
    -150 + noise(8),
    // gyroscope (dps): the sway's rate of turn
    noise(0.5),
    noise(0.5),
    (0.06 * 2 * Math.PI * 0.15 * Math.cos(2 * Math.PI * 0.15 * s) * 180) / Math.PI + noise(0.5),
    // magnetometer (µT)
    22 + noise(1),
    -4 + noise(1),
    40 + noise(1),
  ];

  return { fingers, imu };
}

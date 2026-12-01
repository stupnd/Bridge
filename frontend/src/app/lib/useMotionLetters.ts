/**
 * Live J/Z detection for Translate. The handshape model only sees a still
 * hand, so the two moving letters are found here instead: the last 1.5 s of
 * glove frames are checked against the J and Z rules in imu.ts every 100 ms.
 */
import { useEffect, useRef, useState } from "react";
import { useSensor } from "../context/SensorContext";
import { computeFeatures, Features, Frame, mag3, motionLetter } from "./imu";

/** Long enough for a slow J or Z (the recordings took about 1 s). */
const WINDOW_MS = 1500;
const CHECK_MS = 100;
/** "Moving" = gyro RMS above MOVING_DPS over the last MOVING_WINDOW_MS. A held letter stays under 6°/s. */
const MOVING_WINDOW_MS = 300;
export const MOVING_DPS = 25;

export type MotionState = {
  /** The hand is moving right now, so static letters shouldn't be typed. */
  moving: boolean;
  /** What the J/Z rules see: the last WINDOW_MS of motion. Null until there's data. */
  features: Features | null;
  /** When each J/Z was read (performance.now() ms), newest last, for marking on a chart. */
  detections: { t: number; letter: "J" | "Z" }[];
};

/** Calls `onLetter` when the hand traces a J or Z. */
export function useMotionLetters(active: boolean, onLetter: (letter: "J" | "Z") => void): MotionState {
  const { subscribe, calibration } = useSensor();
  const [moving, setMoving] = useState(false);
  const [features, setFeatures] = useState<Features | null>(null);
  const [detections, setDetections] = useState<MotionState["detections"]>([]);
  const onLetterRef = useRef(onLetter);
  onLetterRef.current = onLetter;
  const calibrationRef = useRef(calibration);
  calibrationRef.current = calibration;

  useEffect(() => {
    if (!active) {
      setMoving(false);
      setFeatures(null);
      return;
    }
    let buffer: Frame[] = [];
    // After a J or Z, wait for the hand to go still before reading another,
    // so the end of one trace isn't read as a second letter.
    let armed = true;
    const unsubscribe = subscribe((f) => {
      buffer.push(f);
      const cutoff = f.t - WINDOW_MS;
      while (buffer.length && buffer[0].t < cutoff) buffer.shift();
    });
    const timer = setInterval(() => {
      if (buffer.length < 10) return;
      const end = buffer[buffer.length - 1].t;
      const recent = buffer.filter((f) => f.t >= end - MOVING_WINDOW_MS);
      const rms = Math.sqrt(recent.reduce((s, f) => s + mag3(f.gyr) ** 2, 0) / recent.length);
      setMoving(rms > MOVING_DPS);
      const f = computeFeatures(buffer, calibrationRef.current);
      setFeatures(f);
      if (!armed) {
        if (rms > MOVING_DPS) return;
        armed = true;
        buffer = [];
        return;
      }
      const letter = motionLetter(f);
      if (letter) {
        onLetterRef.current(letter);
        setDetections((d) => [...d.slice(-9), { t: end, letter }]);
        armed = false;
      }
    }, CHECK_MS);
    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [active, subscribe]);

  return { moving, features, detections };
}

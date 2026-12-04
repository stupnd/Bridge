/** Flex calibration shared by every page, one per glove (localStorage). */
import type { Hand } from "./hands";

/** Before two gloves, the one calibration lived here. It's moved to a hand on first load. */
export const FLEX_CALIB_STORAGE_KEY = "bridge-hand-flex-calibration";

function storageKey(hand?: Hand): string {
  return hand ? `${FLEX_CALIB_STORAGE_KEY}-${hand}` : FLEX_CALIB_STORAGE_KEY;
}

export type FlexCalibrationStored = {
  straight: number[];
  bent: number[];
};

export function defaultStraight(): number[] {
  return [0, 0, 0, 0, 0];
}

export function defaultBent(): number[] {
  return [4095, 4095, 4095, 4095, 4095];
}

/** Returns null if nothing saved yet. Without `hand`, reads the pre-two-glove calibration. */
export function loadFlexCalibration(hand?: Hand): FlexCalibrationStored | null {
  try {
    const raw = localStorage.getItem(storageKey(hand));
    if (!raw) return null;
    const p = JSON.parse(raw) as { straight?: number[]; bent?: number[] };
    if (
      Array.isArray(p.straight) &&
      Array.isArray(p.bent) &&
      p.straight.length === 5 &&
      p.bent.length === 5
    ) {
      return { straight: [...p.straight], bent: [...p.bent] };
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Moves the old single-glove calibration to `hand` (once), so nobody has to recalibrate. */
export function migrateLegacyCalibration(hand: Hand) {
  const legacy = loadFlexCalibration();
  if (!legacy) return;
  if (!loadFlexCalibration(hand)) saveFlexCalibration(legacy.straight, legacy.bent, hand);
  try {
    localStorage.removeItem(FLEX_CALIB_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadFlexCalibrationWithDefaults(hand?: Hand): FlexCalibrationStored {
  return loadFlexCalibration(hand) ?? {
    straight: defaultStraight(),
    bent: defaultBent(),
  };
}

export function saveFlexCalibration(straight: number[], bent: number[], hand?: Hand) {
  localStorage.setItem(storageKey(hand), JSON.stringify({ straight, bent }));
}

export function clearFlexCalibrationStorage(hand?: Hand) {
  localStorage.removeItem(storageKey(hand));
}

/**
 * Best-guess 0–1 bend before any calibration. The glove's flex sensors read
 * lower as a finger bends (straight ≈ 1800, fist ≈ 900), so lower raw = more bent.
 */
export function rawToBendUncalibrated(raw: number): number {
  return Math.max(0, Math.min(1, 1 - raw / 4095));
}

/** Map raw ADC to 0–1 bend: straight → 0, bent → 1 (either polarity). */
export function rawToBendNormalized(
  raw: number,
  straight: number,
  bent: number
): number {
  const span = bent - straight;
  if (Math.abs(span) < 1) {
    return rawToBendUncalibrated(raw);
  }
  return Math.max(0, Math.min(1, (raw - straight) / span));
}

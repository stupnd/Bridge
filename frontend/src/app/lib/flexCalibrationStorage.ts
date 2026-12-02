/** Flex calibration shared by every page (localStorage). */

export const FLEX_CALIB_STORAGE_KEY = "bridge-hand-flex-calibration";
/** Where a two-glove build of the app kept per-hand calibrations; read once, then moved back. */
const PER_HAND_KEYS = [`${FLEX_CALIB_STORAGE_KEY}-L`, `${FLEX_CALIB_STORAGE_KEY}-R`];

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

/** Returns null if nothing saved yet. */
export function loadFlexCalibration(): FlexCalibrationStored | null {
  return readCalibration(FLEX_CALIB_STORAGE_KEY) ?? moveBackPerHandCalibration();
}

function moveBackPerHandCalibration(): FlexCalibrationStored | null {
  for (const key of PER_HAND_KEYS) {
    const c = readCalibration(key);
    if (!c) continue;
    try {
      saveFlexCalibration(c.straight, c.bent);
      PER_HAND_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    return c;
  }
  return null;
}

function readCalibration(key: string): FlexCalibrationStored | null {
  try {
    const raw = localStorage.getItem(key);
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

export function loadFlexCalibrationWithDefaults(): FlexCalibrationStored {
  return loadFlexCalibration() ?? {
    straight: defaultStraight(),
    bent: defaultBent(),
  };
}

export function saveFlexCalibration(straight: number[], bent: number[]) {
  localStorage.setItem(FLEX_CALIB_STORAGE_KEY, JSON.stringify({ straight, bent }));
}

export function clearFlexCalibrationStorage() {
  localStorage.removeItem(FLEX_CALIB_STORAGE_KEY);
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

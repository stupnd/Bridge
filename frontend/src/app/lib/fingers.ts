/**
 * The five fingers, in sensor order, with the ink each one is drawn in everywhere.
 * Colour means a finger and nothing else (see .bunshin/direction.md).
 */
export const FINGERS = [
  { key: "thumb", name: "Thumb", color: "var(--finger-thumb)" },
  { key: "index", name: "Index", color: "var(--finger-index)" },
  { key: "middle", name: "Middle", color: "var(--finger-middle)" },
  { key: "ring", name: "Ring", color: "var(--finger-ring)" },
  { key: "pinky", name: "Pinky", color: "var(--finger-pinky)" },
] as const;

export type FingerKey = (typeof FINGERS)[number]["key"];

/** A finger's ink mixed toward the ground, for tracks and resting states. */
export const fingerTint = (color: string, pct = 18) => `color-mix(in srgb, ${color} ${pct}%, var(--ground))`;

/**
 * A working flex divider never reads near 0 (a full fist is ~450+). 0 means that
 * finger's circuit is open: a cracked joint at the sensor's base, or a cracked sensor.
 * Same threshold as FLEX_OPEN_BELOW in esp32.ino.
 */
export const FLEX_OPEN_BELOW = 50;

/** Indexes of fingers whose sensor has lost contact. Ignores an all-zero glove (no data yet). */
export function deadFingers(raw: number[]): number[] {
  if (raw.every((v) => v === 0)) return [];
  return raw.flatMap((v, i) => (v < FLEX_OPEN_BELOW ? [i] : []));
}

/** e.g. "Ring" or "Middle and ring". */
export function fingerList(indexes: number[]): string {
  const names = indexes.map((i, k) => (k === 0 ? FINGERS[i].name : FINGERS[i].name.toLowerCase()));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] ?? "";
}

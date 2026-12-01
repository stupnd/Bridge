/**
 * Which gloves are in use: one hand or two, and which hand is dominant.
 * Saved in localStorage so every page (and a reload) uses the same setup.
 */

export type Hand = "L" | "R";
export type HandMode = "one" | "two";
export type HandSetup = { mode: HandMode; dominant: Hand };

export const HANDS: Hand[] = ["L", "R"];

const SETUP_KEY = "bridge-hand-setup";
const DEFAULT_SETUP: HandSetup = { mode: "one", dominant: "R" };

export function otherHand(h: Hand): Hand {
  return h === "L" ? "R" : "L";
}

export function handName(h: Hand): string {
  return h === "L" ? "left" : "right";
}

/** Dominant hand first, then the other one in two-hand mode. */
export function activeHands(setup: HandSetup): Hand[] {
  return setup.mode === "two" ? [setup.dominant, otherHand(setup.dominant)] : [setup.dominant];
}

export function loadHandSetup(): HandSetup {
  try {
    const p = JSON.parse(localStorage.getItem(SETUP_KEY) ?? "null") as Partial<HandSetup> | null;
    if (p && (p.mode === "one" || p.mode === "two") && (p.dominant === "L" || p.dominant === "R")) {
      return { mode: p.mode, dominant: p.dominant };
    }
  } catch {
    /* ignore */
  }
  // Before this setting existed, the Collect page remembered a hand: keep using it.
  try {
    if (localStorage.getItem("bridge-collect-hand") === "L") return { ...DEFAULT_SETUP, dominant: "L" };
  } catch {
    /* ignore */
  }
  return DEFAULT_SETUP;
}

export function saveHandSetup(s: HandSetup) {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

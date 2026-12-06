/**
 * Which gloves are in use: one hand or two, and which hand is dominant.
 * Saved in localStorage so every page (and a reload) uses the same setup.
 */

export type Hand = "L" | "R";
export type HandMode = "one" | "two";
export type HandSetup = { mode: HandMode; dominant: Hand };

export const HANDS: Hand[] = ["L", "R"];

const SETUP_KEY = "bridge-hand-setup";
/**
 * The team uses one glove, on the left hand, and the models are trained on left-glove
 * recordings. The setup is fixed to that: a saved "right" (the old default) made the app run
 * the mirrored right-hand model on the left glove's data, which recognized signs wrongly.
 */
const FIXED_SETUP: HandSetup = { mode: "one", dominant: "L" };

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

/** Always one left glove (see FIXED_SETUP); a setup saved by an older version is ignored. */
export function loadHandSetup(): HandSetup {
  return FIXED_SETUP;
}

export function saveHandSetup(s: HandSetup) {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

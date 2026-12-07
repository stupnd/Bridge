/**
 * The words the glove's word model knows, for the Learn page: how each one is signed, and the
 * typical finger bends while signing it.
 *
 * `bends` (thumb, index, middle, ring, pinky; 0 straight … 1 bent) are the median calibrated
 * bends over the middle half of the team's recordings of each word (ml/ data, Dec 2026), so the
 * diagram shows the handshape the model was trained on. `takes` is how many recordings it had.
 * How-to text follows common ASL descriptions (Lifeprint, Signing Savvy), one-handed for the glove.
 */

export type WordGroup = "Greetings" | "Needs" | "Answers and questions";

export type AslWord = {
  label: string;
  /** What it means in English. */
  english: string;
  group: WordGroup;
  /** The handshape, in a few words. */
  shape: string;
  /** Where it's made. */
  where: string;
  /** The movement; null if the hand stays still. */
  move: string | null;
  bends: [number, number, number, number, number];
  takes: number;
  tip?: string;
};

export const WORDS: AslWord[] = [
  {
    label: "HELLO", english: "Hello", group: "Greetings",
    shape: "Flat hand, fingers together", where: "Fingertips by your temple",
    move: "Move the hand out and away, like a small salute", bends: [0, 0.03, 0.17, 0, 0], takes: 11,
  },
  {
    label: "THANK YOU", english: "Thank you", group: "Greetings",
    shape: "Flat hand, fingers together", where: "Fingertips at your chin",
    move: "Move the hand forward and down, toward the person", bends: [0.18, 0.12, 0.04, 0, 0], takes: 14,
  },
  {
    label: "PLEASE", english: "Please", group: "Greetings",
    shape: "Flat hand, fingers together", where: "Palm flat on your chest",
    move: "Rub a circle on your chest", bends: [0, 0.09, 0, 0, 0], takes: 6,
    tip: "PLEASE and SORRY are the same circle: PLEASE is a flat hand, SORRY is a fist.",
  },
  {
    label: "SORRY", english: "Sorry", group: "Greetings",
    shape: "Fist, thumb resting at the side (A)", where: "On your chest",
    move: "Rub a circle on your chest", bends: [0.52, 0.95, 0.94, 1, 0.92], takes: 12,
  },
  {
    label: "I LOVE YOU", english: "I love you", group: "Greetings",
    shape: "Thumb, index and pinky out; middle and ring folded", where: "In front of you, palm facing out",
    move: null, bends: [0, 0.15, 0.86, 0.93, 0.07], takes: 6,
    tip: "Hold it still for about two seconds; the model reads a 2.5 second window.",
  },
  {
    label: "SEE YOU", english: "See you!", group: "Greetings",
    shape: "Index and middle out in a V", where: "Fingertips near your eyes",
    move: "Move the V forward, toward the person", bends: [0.41, 0, 0.07, 0.86, 0.58], takes: 10,
  },
  {
    label: "CALL YOU", english: "I'll call you.", group: "Greetings",
    shape: "Thumb and pinky out (Y), like a phone", where: "By your ear",
    move: "Hold it at your ear, then move it toward the person", bends: [0, 0.97, 0.98, 0.72, 0.3], takes: 9,
  },
  {
    label: "LATER", english: "Later", group: "Greetings",
    shape: "Thumb and index out in an L", where: "In front of your shoulder",
    move: "Tip the index finger forward, pivoting on the thumb", bends: [0, 0.29, 0.87, 0.87, 0.64], takes: 11,
  },
  {
    label: "EAT", english: "Eat / food", group: "Needs",
    shape: "Fingertips together on the thumb (flat O)", where: "At your mouth",
    move: "Tap your fingertips to your mouth twice", bends: [0.38, 0.74, 0.64, 0.47, 0.4], takes: 28,
  },
  {
    label: "DRINK", english: "Drink", group: "Needs",
    shape: "Curved C, as if holding a cup", where: "In front of your mouth",
    move: "Tip the C toward your mouth, like taking a sip", bends: [0.15, 0.58, 0.65, 0.48, 0.24], takes: 28,
    tip: "DRINK and EAT both happen at the mouth; keep the C open so it isn't read as EAT.",
  },
  {
    label: "HUNGRY", english: "Hungry", group: "Needs",
    shape: "Curved C, palm toward you", where: "Top of your chest",
    move: "Slide down to your stomach", bends: [0.03, 0.55, 0.73, 0.51, 0.02], takes: 13,
  },
  {
    label: "SLEEP", english: "Sleep", group: "Needs",
    shape: "Open hand that closes", where: "In front of your face",
    move: "Draw the hand down over your face, closing it, and close your eyes", bends: [0.62, 0.98, 0.97, 0.94, 0.57], takes: 11,
    tip: "The fingers start open and end closed; the diagram shows the closed end.",
  },
  {
    label: "BATHROOM", english: "Bathroom", group: "Needs",
    shape: "Fist with the thumb between index and middle (T)", where: "In front of your chest",
    move: "Shake the hand side to side", bends: [0.88, 0.85, 0.91, 0.85, 0.88], takes: 16,
  },
  {
    label: "WANT", english: "Want", group: "Needs",
    shape: "Clawed hand, palm up", where: "In front of you",
    move: "Pull the hand toward you while curling the fingers", bends: [0.36, 0.78, 0.87, 0.65, 0.11], takes: 10,
  },
  {
    label: "ME", english: "I / me", group: "Answers and questions",
    shape: "Index finger pointing, others folded", where: "At your chest",
    move: "Point at your chest and hold", bends: [0.57, 0.56, 0.96, 0.97, 0.81], takes: 20,
    tip: "ME is the hardest word for the model. Point firmly at your chest, keep the other fingers tight, and hold about two seconds.",
  },
  {
    label: "YES", english: "Yes", group: "Answers and questions",
    shape: "Fist (S)", where: "In front of you",
    move: "Nod the fist up and down at the wrist", bends: [0.63, 0.96, 0.96, 0.99, 0.93], takes: 26,
  },
  {
    label: "NO", english: "No", group: "Answers and questions",
    shape: "Index and middle together, thumb out", where: "In front of you",
    move: "Snap index and middle down onto the thumb", bends: [0.72, 0.75, 0.73, 0.82, 0.79], takes: 14,
    tip: "The snap is quick: the diagram shows the closed end of it.",
  },
  {
    label: "WHERE", english: "Where", group: "Answers and questions",
    shape: "Index finger up, palm out", where: "In front of your shoulder",
    move: "Wag the finger side to side", bends: [0.72, 0.09, 0.86, 0.86, 0.81], takes: 21,
  },
  {
    label: "UNDERSTAND", english: "Understand", group: "Answers and questions",
    shape: "Fist (S) that flicks open", where: "By your forehead",
    move: "Flick the index finger up", bends: [0.03, 0.3, 0.79, 1, 0.86], takes: 11,
  },
];

export const WORD_GROUPS: WordGroup[] = ["Greetings", "Needs", "Answers and questions"];

export const getWord = (label: string) => WORDS.find((w) => w.label === label);

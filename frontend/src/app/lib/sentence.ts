/**
 * Turns a run of recognized signs (ASL glosses, in ASL order) into a plain English sentence:
 *   ME HAPPY          → "I am happy."
 *   ME WANT EAT       → "I want food."
 *   WANT DRINK PLEASE → "I want a drink, please."
 *   ME GO HOME        → "I am going home."
 *   WHERE BATHROOM    → "Where is the bathroom?"
 *   ME NO UNDERSTAND  → "I don't understand."
 *
 * ASL grammar differs from English (no "am/is", the subject is often left out, questions put
 * WHERE at the end), so this is a small set of rules for the signs the glove knows, not a
 * general translator. Signs it doesn't know are passed through in lower case.
 */

/** Words that describe the subject: "ME HAPPY" needs an "am". */
const ADJECTIVES: Record<string, string> = {
  HAPPY: "happy",
  SAD: "sad",
  TIRED: "tired",
  HUNGRY: "hungry",
  THIRSTY: "thirsty",
  GOOD: "good",
  FINE: "fine",
  SORRY: "sorry",
  SICK: "sick",
  READY: "ready",
};

/** Things you can want or need. EAT is also the sign for FOOD, DRINK for "a drink". */
const OBJECTS: Record<string, string> = {
  EAT: "food",
  FOOD: "food",
  DRINK: "a drink",
  WATER: "water",
  BATHROOM: "the bathroom",
  HOME: "home",
  HELP: "help",
  MORE: "more",
};

const VERBS: Record<string, { base: string; third: string; ing: string }> = {
  WANT: { base: "want", third: "wants", ing: "want" },
  NEED: { base: "need", third: "needs", ing: "need" },
  LIKE: { base: "like", third: "likes", ing: "like" },
  LOVE: { base: "love", third: "loves", ing: "love" },
  GO: { base: "go", third: "goes", ing: "going" },
  EAT: { base: "eat", third: "eats", ing: "eating" },
  DRINK: { base: "drink", third: "drinks", ing: "drinking" },
  UNDERSTAND: { base: "understand", third: "understands", ing: "understand" },
  HELP: { base: "help", third: "helps", ing: "helping" },
  SLEEP: { base: "sleep", third: "sleeps", ing: "sleeping" },
};

const SUBJECTS: Record<string, { word: string; be: string; person: 1 | 2 | 3 }> = {
  ME: { word: "I", be: "am", person: 1 },
  I: { word: "I", be: "am", person: 1 },
  YOU: { word: "you", be: "are", person: 2 },
  WE: { word: "we", be: "are", person: 2 },
  THEY: { word: "they", be: "are", person: 2 },
  HE: { word: "he", be: "is", person: 3 },
  SHE: { word: "she", be: "is", person: 3 },
};

/**
 * Multi-word signs whose English depends on what's around them, matched first.
 * Each is a run of glosses (one sign can be two words, like "SEE YOU").
 */
const COMBOS: [string[], string][] = [
  [["SEE YOU", "LATER"], "See you later!"],
  [["CALL YOU", "LATER"], "I'll call you later."],
  [["ME", "CALL YOU", "LATER"], "I'll call you later."],
  [["ME", "CALL YOU"], "I'll call you."],
  [["ME", "DON'T KNOW"], "I don't know."],
  [["ME", "HUNGRY"], "I am hungry."],
  [["ME", "SLEEP"], "I'm going to sleep."],
  [["SLEEP"], "I'm going to sleep."],
  [["HELLO", "ME", "HUNGRY"], "Hello! I am hungry."],
];

/** Whole phrases signed as one. */
const PHRASES: Record<string, string> = {
  "I LOVE YOU": "I love you.",
  "THANK YOU": "Thank you.",
  HELLO: "Hello!",
  BYE: "Bye!",
  "SEE YOU": "See you!",
  "CALL YOU": "I'll call you.",
  "DON'T KNOW": "I don't know.",
  LATER: "Later.",
  YES: "Yes.",
  NO: "No.",
};

/**
 * Signs the model mixes up, fixed by the sign before them. BATHROOM and YES are both fists told
 * apart only by the movement, and after WHERE the signer is asking where something is, so a YES
 * right after WHERE is taken to be BATHROOM.
 */
const AFTER: Record<string, Record<string, string>> = {
  WHERE: { YES: "BATHROOM" },
};
/** How long after the previous word the fix still applies (ms): the same sentence. */
export const CONTEXT_MS = 7000;

/** The sign to type, given the word typed before it (and how long ago). */
export function signInContext(label: string, prev: { label: string; at: number } | null, now: number): string {
  if (!prev || now - prev.at > CONTEXT_MS) return label;
  return AFTER[prev.label]?.[label] ?? label;
}

/** What to say aloud for one sign as it's recognized. */
export function spokenWord(label: string): string {
  if (label === "ME") return "I";
  if (label === "REST") return "";
  return label.length === 1 ? label : label.toLowerCase();
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One sentence from a run of glosses. */
export function glossToEnglish(glosses: string[]): string {
  const g = glosses.map((x) => x.trim().toUpperCase()).filter((x) => x && x !== "REST");
  if (!g.length) return "";
  const combo = COMBOS.find(([run]) => run.length === g.length && run.every((x, i) => x === g[i]));
  if (combo) return combo[1];
  // "... LATER" at the end: the rest of the sentence, then "later".
  if (g.length > 1 && g[g.length - 1] === "LATER") {
    const head = glossToEnglish(g.slice(0, -1)).replace(/[.!?]$/, "");
    if (!head) return "Later.";
    // "I eat" + later → "I'll eat later"; "I'm going to sleep" + later → "I'll sleep later".
    const plain = /^(I|You|We|They) (\w+)$/.exec(head) ?? /^(I)'m going to (\w+)$/.exec(head);
    return plain ? `${plain[1]}'ll ${plain[2]} later.` : `${head} later.`;
  }
  if (g.length === 1 && PHRASES[g[0]]) return PHRASES[g[0]];

  // Pieces said on their own, wherever they come: "please" goes at the end.
  const please = g.includes("PLEASE");
  let rest = g.filter((x) => x !== "PLEASE");
  const lead = rest.filter((x) => PHRASES[x] && x !== "NO");
  rest = rest.filter((x) => !(PHRASES[x] && x !== "NO"));
  const out: string[] = lead.map((x) => PHRASES[x]);

  if (rest.length) {
    // Questions: WHERE goes first in English. "BATHROOM WHERE" / "WHERE BATHROOM".
    if (rest.includes("WHERE")) {
      const thing = rest.filter((x) => x !== "WHERE" && !SUBJECTS[x]).map((x) => OBJECTS[x] ?? x.toLowerCase());
      out.push(`Where is ${thing.join(" ") || "it"}${please ? ", please" : ""}?`);
      return out.join(" ");
    }

    let subject = SUBJECTS[rest[0]];
    if (subject) rest = rest.slice(1);
    // ASL often leaves the subject out ("WANT EAT"): it's the signer.
    subject ??= SUBJECTS.ME;
    const be = subject.be;
    const words: string[] = [subject.word];
    let negate = false;
    let verbSeen = false;

    for (let i = 0; i < rest.length; i++) {
      const w = rest[i];
      if (w === "NO" || w === "NOT") {
        negate = true;
        continue;
      }
      const verb = VERBS[w];
      if (ADJECTIVES[w] && !verbSeen) {
        words.push(negate ? `${be} not` : be, ADJECTIVES[w]);
        negate = false;
        continue;
      }
      if (verb && !verbSeen) {
        verbSeen = true;
        const doWord = subject.person === 3 ? "doesn't" : "don't";
        if (negate) words.push(doWord, verb.base);
        else if (w === "GO") words.push(be, verb.ing); // "I am going home"
        else words.push(subject.person === 3 ? verb.third : verb.base);
        negate = false;
        continue;
      }
      // WANT/NEED + an action that isn't also a thing: "want to sleep".
      if (verbSeen && verb && !OBJECTS[w]) {
        words.push("to", verb.base);
        continue;
      }
      // After a verb, signs are what it's about: EAT → "food", DRINK → "a drink".
      if (verbSeen && OBJECTS[w]) {
        words.push(OBJECTS[w]);
        continue;
      }
      if (ADJECTIVES[w]) {
        words.push(ADJECTIVES[w]);
        continue;
      }
      words.push(SUBJECTS[w]?.word === "I" ? "me" : SUBJECTS[w]?.word ?? w.toLowerCase());
    }
    // Only a subject and "no": "No."
    if (words.length === 1 && negate) out.push("No.");
    else if (words.length > 1 || subject !== SUBJECTS.ME) out.push(`${cap(words.join(" "))}${please ? ", please" : ""}.`);
    // ME on its own (pointing at yourself): "Me." Without this it came out as nothing.
    else if (g.includes("ME")) out.push(`Me${please ? ", please" : ""}.`);
    else if (please) out.push("Please.");
  } else if (please) {
    out.push("Please.");
  }
  return out.join(" ");
}

/** Splits recognized signs into sentences at pauses, and translates each. */
export function signsToSentences(signs: { label: string; at: number }[], pauseMs = 3500): string[] {
  const sentences: string[][] = [];
  let last = -Infinity;
  for (const s of signs) {
    if (s.at - last > pauseMs || !sentences.length) sentences.push([]);
    sentences[sentences.length - 1].push(s.label);
    last = s.at;
  }
  return sentences.map(glossToEnglish).filter(Boolean);
}

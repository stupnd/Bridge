/**
 * Read typed signs aloud with the browser's own text-to-speech (Web Speech API).
 * Off until turned on; the choice is remembered in this browser.
 */
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "bridge-speak-signs";

/** macOS joke and effect voices: never picked. */
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|fred|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy/i;

/** Higher is better: downloaded natural voices first, then Google's, then Samantha. */
function voiceScore(v: SpeechSynthesisVoice): number {
  if (!/^en[-_]/i.test(v.lang) || NOVELTY.test(v.name)) return -1;
  let score = /^en[-_]US/i.test(v.lang) ? 10 : 5;
  if (/premium/i.test(v.name)) score += 60;
  if (/enhanced|neural|natural/i.test(v.name)) score += 50;
  if (/^google/i.test(v.name)) score += 40;
  if (/samantha|ava|zoe|allison|susan|evan|nathan|tom/i.test(v.name)) score += 30;
  return score;
}

let bestVoice: SpeechSynthesisVoice | null = null;
/** The best voice built into the computer: used when an online voice (Google's) fails offline. */
let localVoice: SpeechSynthesisVoice | null = null;
const best = (voices: SpeechSynthesisVoice[]) =>
  voices.reduce<SpeechSynthesisVoice | null>((b, v) => (voiceScore(v) > (b ? voiceScore(b) : -1) ? v : b), null);
function pickVoice() {
  const voices = window.speechSynthesis.getVoices();
  bestVoice = best(voices);
  localVoice = best(voices.filter((v) => v.localService));
}
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  pickVoice();
  window.speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
}

export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function useSpeech() {
  const [enabled, setEnabledState] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === "on";
    } catch {
      return false;
    }
  });

  const setEnabled = useCallback((on: boolean) => {
    setEnabledState(on);
    try {
      localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
    } catch {
      /* ignore */
    }
    if (!on && speechSupported()) window.speechSynthesis.cancel();
  }, []);

  // Stop talking when the page goes away.
  useEffect(() => () => {
    if (speechSupported()) window.speechSynthesis.cancel();
  }, []);

  /** Says `text` if speech is on. Signs that arrive while one is being said wait their turn. */
  const speak = useCallback(
    (text: string) => {
      if (!enabled || !speechSupported() || !text.trim()) return;
      // A lone letter stays a capital so it's read as its name ("A", not "uh").
      // Sentences keep their capitals and punctuation, so they're read with the right tone.
      const t = text.trim();
      const u = new SpeechSynthesisUtterance(t.length === 1 || /[.!?]$/.test(t) ? t : t.toLowerCase());
      if (!bestVoice) pickVoice();
      if (bestVoice) u.voice = bestVoice;
      u.lang = bestVoice?.lang ?? "en-US";
      u.rate = 0.95;
      // No internet: an online voice errors out. Say it again with the built-in voice.
      u.onerror = (e) => {
        if (!localVoice || u.voice === localVoice || e.error === "interrupted" || e.error === "canceled") return;
        const again = new SpeechSynthesisUtterance(u.text);
        again.voice = localVoice;
        again.lang = localVoice.lang;
        again.rate = u.rate;
        window.speechSynthesis.speak(again);
      };
      window.speechSynthesis.speak(u);
    },
    [enabled]
  );

  return { enabled, setEnabled, speak, supported: speechSupported() };
}

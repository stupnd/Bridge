/**
 * Sign recognition for the client view: the same recognizers as the Translate page,
 * without the controls. Uses the wearer's own taught signs when there are any (taught
 * on the admin Translate page), otherwise the team model for letters or words.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSensor } from "../context/SensorContext";
import { modelInfo, REST, STABLE_RUNS, useGloveModel, type SignSet } from "./gloveModel";
import { loadTakes, PERSONAL_STABLE_RUNS, REST as PERSONAL_REST, usePersonalModel } from "./personalSigns";
import { appendSign } from "./signText";
import { useSpeech } from "./speech";
import { signsToSentences, spokenWord } from "./sentence";

/** A pause this long after a word ends the sentence: it is shown and said in English. Words come
 * at least ~4.5 s apart (1.5 s break, 2.5 s to refill the window, 3 agreeing runs), so this is longer. */
export const SENTENCE_PAUSE_MS = 7000;

/** Shared with the Translate page, so both remember the same choice. */
const SIGN_SET_KEY = "bridge-translate-sign-set";
/** J and Z are traced from another hand shape that's often typed first: replace it (see Translate). */
const TRACED_LETTERS = ["J", "Z"];
const TRACE_REPLACES_WITHIN_MS = 2000;

export type ReaderPhase = "loading" | "error" | "warming" | "idle" | "holding" | "typed" | "rest";

export function useSignReader(active: boolean) {
  const { setup } = useSensor();
  const [text, setText] = useState("");
  const [lastTyped, setLastTyped] = useState<string | null>(null);
  const lastLetterAt = useRef(-Infinity);
  const speech = useSpeech();
  /** Words signed so far, with when, for building English sentences. */
  const [words, setWords] = useState<{ label: string; at: number }[]>([]);
  const sentenceTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (sentenceTimer.current !== null) window.clearTimeout(sentenceTimer.current);
  }, []);

  const takes = useMemo(loadTakes, []);
  const personal = takes.some((t) => t.label !== PERSONAL_REST);
  const [signSet, setSignSetState] = useState<SignSet>(() =>
    localStorage.getItem(SIGN_SET_KEY) === "words" ? "words" : "letters"
  );
  const setSignSet = (next: SignSet) => {
    setSignSetState(next);
    localStorage.setItem(SIGN_SET_KEY, next);
  };

  const onSign = (label: string) => {
    if (label.length > 1) {
      // Words: build a sentence, and say it in English once the signer pauses.
      const at = performance.now();
      setWords((w) => {
        const next = [...w, { label, at }];
        if (sentenceTimer.current !== null) window.clearTimeout(sentenceTimer.current);
        sentenceTimer.current = window.setTimeout(() => {
          const all = signsToSentences(next, SENTENCE_PAUSE_MS);
          const sentence = all[all.length - 1];
          if (sentence) speech.speak(sentence);
        }, SENTENCE_PAUSE_MS);
        return next;
      });
    } else {
      speech.speak(spokenWord(label));
    }
    const now = performance.now();
    const replace = TRACED_LETTERS.includes(label) && now - lastLetterAt.current < TRACE_REPLACES_WITHIN_MS;
    setText((t) => appendSign(replace && /[A-Z]$/.test(t) ? t.slice(0, -1) : t, label));
    lastLetterAt.current = label.length === 1 && !TRACED_LETTERS.includes(label) ? now : -Infinity;
    setLastTyped(label);
  };

  const personalModel = usePersonalModel(active && personal, takes, onSign);
  const teamModel = useGloveModel(active && !personal, signSet, onSign);
  const model = personal ? personalModel : teamModel;
  const stableRuns = personal ? PERSONAL_STABLE_RUNS : STABLE_RUNS;
  const restMs = modelInfo(signSet, setup.dominant).restMs;

  const run = model.status === "running" ? model.run : null;
  const resting = run?.phase === "rest";
  const current = resting ? lastTyped : run?.accepted && run.accepted !== REST && run.accepted !== PERSONAL_REST ? run.accepted : null;
  const typed = resting || (!!current && current === lastTyped && run?.agreeing === stableRuns);
  const progress = resting ? 1 - run!.restLeft / Math.max(1, restMs) : current ? run!.agreeing / stableRuns : 0;

  const phase: ReaderPhase =
    model.status === "loading" ? "loading"
    : model.status === "error" ? "error"
    : model.status === "warming" ? "warming"
    : resting ? "rest"
    : typed ? "typed"
    : current ? "holding"
    : "idle";

  return {
    phase,
    /** The sign being read right now, or null. */
    current,
    /** During the break after a word: seconds left (rounded up), else 0. */
    restSeconds: resting ? Math.ceil((run?.restLeft ?? 0) / 1000) : 0,
    /** 0–1: how close the current sign is to being typed (or the rest buffer running out). */
    progress,
    text,
    /** The words signed so far as English sentences (split at pauses). */
    sentences: signsToSentences(words, SENTENCE_PAUSE_MS),
    clear: () => {
      setText("");
      setWords([]);
      if (sentenceTimer.current !== null) window.clearTimeout(sentenceTimer.current);
    },
    /** True when the wearer's own taught signs are used (no letters/words choice then). */
    personal,
    signSet,
    setSignSet,
    speech,
  };
}

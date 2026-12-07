/**
 * Words the wearer adds to their own vocabulary on the Learn page: the sign's name, what it
 * means and their own notes on how to sign it. Recognizing them uses the taught-signs takes
 * (personalSigns.ts), recorded under the same name. Saved in this browser.
 */
import { useState } from "react";

export type CustomWord = { label: string; english: string; how: string; addedAt: string };

const STORAGE_KEY = "bridge-custom-words";
export const LABEL_MAX = 40;

export function loadCustomWords(): CustomWord[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** The name a sign is stored and recognized under: upper case, single spaces, like the team's labels. */
export const toLabel = (name: string) => name.trim().replace(/\s+/g, " ").toUpperCase().slice(0, LABEL_MAX);

export function useCustomWords() {
  const [words, setWords] = useState<CustomWord[]>(loadCustomWords);
  const save = (next: CustomWord[]) => {
    setWords(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage full or blocked: the list still works until reload */
    }
  };
  return {
    words,
    add: (w: Omit<CustomWord, "addedAt">) => save([...words, { ...w, addedAt: new Date().toISOString() }]),
    remove: (label: string) => save(words.filter((w) => w.label !== label)),
  };
}

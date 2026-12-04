/**
 * Light / dark mode. "auto" follows the computer's setting. The choice is saved in this
 * browser; index.html applies it before the page draws, so there's no white flash.
 * Colours come from the tokens in styles/theme.css, switched by <html data-theme="dark">.
 */
import { useEffect, useState } from "react";

export type ThemeChoice = "auto" | "light" | "dark";
const KEY = "bridge-theme";
const CHANGED = "bridge-theme-changed";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

export function loadTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : "auto";
  } catch {
    return "auto";
  }
}

const resolve = (c: ThemeChoice): "light" | "dark" => (c === "auto" ? (media().matches ? "dark" : "light") : c);

function apply(c: ThemeChoice) {
  const dark = resolve(c) === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#15141a" : "#faf9f6");
}

export function saveTheme(c: ThemeChoice) {
  try {
    if (c === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, c);
  } catch {
    /* ignore */
  }
  apply(c);
  window.dispatchEvent(new Event(CHANGED));
}

/** The saved choice and whether the page is dark now (follows the computer in "auto"). */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>(loadTheme);
  const [dark, setDark] = useState(() => resolve(loadTheme()) === "dark");
  useEffect(() => {
    const sync = () => {
      const c = loadTheme();
      apply(c);
      setChoice(c);
      setDark(resolve(c) === "dark");
    };
    const m = media();
    m.addEventListener("change", sync);
    window.addEventListener(CHANGED, sync);
    return () => {
      m.removeEventListener("change", sync);
      window.removeEventListener(CHANGED, sync);
    };
  }, []);
  return { choice, dark, setChoice: saveTheme };
}

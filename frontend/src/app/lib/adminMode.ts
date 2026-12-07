/**
 * Admin mode: shows the team's technical pages (Translate with model details, Glove diagnostics,
 * Display for the Pi, and the Collect / Lab / Replay tools). Off by default; turned on from the
 * Account page and remembered in this browser.
 */
import { useSyncExternalStore } from "react";

const KEY = "bridge-admin-mode";
const listeners = new Set<() => void>();

export function isAdminMode(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setAdminMode(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useAdminMode(): boolean {
  return useSyncExternalStore(subscribe, isAdminMode, () => false);
}

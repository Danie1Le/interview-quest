// Colour theme: dark by default, light on request. Kept per browser under THEME_KEY.
// index.html ships `data-theme="dark"` on <html> and an inline script switches it to light
// before first paint when THEME_KEY holds "light" (missing or anything else = dark).
import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";

/** `"dark"` or `"light"`. Missing or anything else means dark. Not part of the exported state. */
export const THEME_KEY = "interview-quest-v2-theme";

/** The theme on <html> now. */
export function currentTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

const listeners = new Set<() => void>();

/** Apply `theme` to <html>, save it for this browser (best effort) and tell subscribers. */
export function setTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // storage unavailable: the theme still holds until the page closes
  }
  for (const l of listeners) l();
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The current theme; re-renders when `setTheme` changes it. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}

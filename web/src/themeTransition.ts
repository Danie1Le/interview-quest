// Theme switch with a circle reveal from the toggle (View Transitions API). Only the top bar toggle uses it.
import { currentTheme, setTheme, type Theme } from "./theme";

/** Distance from (x, y) to the farthest corner of a w by h viewport: the radius that covers it all. */
export function revealRadius(x: number, y: number, w: number, h: number): number {
  return Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
}

const REVEAL_MS = 450;
let running: ViewTransition | null = null;
let target: Theme | null = null; // the theme a running reveal is heading to; the page still shows the old one until its first frame

/** Flip the theme, as a circle growing from `origin`'s centre. Switches at once without view transitions or with reduced motion. */
export function switchTheme(origin: HTMLElement): void {
  const next: Theme = (target ?? currentTheme()) === "dark" ? "light" : "dark";
  if (typeof document.startViewTransition !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setTheme(next);
    return;
  }
  // A click mid-reveal finishes the old one first, so its snapshot never lingers over the new theme.
  running?.skipTransition();
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const radius = revealRadius(x, y, window.innerWidth, window.innerHeight);
  const t = document.startViewTransition(() => setTheme(next));
  running = t;
  target = next;
  void t.finished.finally(() => {
    if (running === t) running = target = null;
  });
  void t.ready
    .then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: REVEAL_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => {}); // skipped transition: the theme is already set
}

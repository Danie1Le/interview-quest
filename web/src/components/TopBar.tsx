import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import type { Route } from "../router";
import { useTheme } from "../theme";
import { switchTheme } from "../themeTransition";
import { MoonIcon, SunIcon } from "./icons";
import { useSync } from "../syncSession";
import { STATUS_TEXT, type SyncStatus } from "../logic/syncEngine";
import { barHidden, nextPeak, takeJump } from "../logic/scrollChrome";

const NAV = [
  { name: "today", href: "#/", label: "Today" },
  { name: "neetcode", href: "#/neetcode", label: "NeetCode" },
  { name: "roadmap", href: "#/roadmap", label: "System Design" },
  { name: "whiteboard", href: "#/whiteboard", label: "Whiteboard" },
  { name: "backup", href: "#/backup", label: "Backup" },
] as const;

/** New Issue on the public repo with the title pre-filled, so a student can report a bug or suggest a Lesson. */
const FEEDBACK_URL = "https://github.com/Danie1Le/interview-quest/issues/new?title=Feedback%3A%20";

/** Nav link in its idle (non-current) state; the Feedback link shares it. */
const IDLE_LINK = "rounded-sm text-muted no-underline hover:text-text";

/** A plain click on the link to the page already open changes no hash, so scroll to the top here; focus stays on the link. */
function toTop(e: MouseEvent<HTMLAnchorElement>) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  if (e.currentTarget.getAttribute("href") !== (window.location.hash || "#/")) return; // no hash is Today
  e.preventDefault();
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
}

/** Sun in dark theme (switch to light), moon in light theme (switch to dark). Remembered per browser. */
function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={(e) => switchTheme(e.currentTarget)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-control-border bg-transparent text-text"
    >
      {theme === "dark" ? <SunIcon className="size-[18px]" /> : <MoonIcon className="size-[18px]" />}
    </button>
  );
}

const DOT: Record<SyncStatus, string> = { synced: "bg-text", syncing: "bg-muted", offline: "bg-muted", error: "bg-danger", tooBig: "bg-danger" };

/** Signed out: a "Sync" link to Backup. Signed in: a status dot linking there. Nothing where Sync is not available. */
function SyncLink() {
  const sync = useSync();
  if (!sync) return null;
  const { status } = sync.view;
  if (!status)
    return (
      <a href="#/backup" onClick={toTop} className={IDLE_LINK}>
        Sync
      </a>
    );
  const label = `Sync: ${STATUS_TEXT[status]}`;
  return (
    <a href="#/backup" onClick={toTop} aria-label={label} title={label} className="inline-flex size-10 items-center justify-center rounded-full">
      <span className={`size-2.5 rounded-full ${DOT[status]}`} />
    </a>
  );
}

/** Tracks scroll: whether the page is off the top, and (narrow screens only use it) whether the bar should slide away. */
function useBarScroll(ref: RefObject<HTMLElement | null>) {
  const [state, setState] = useState({ scrolled: false, hidden: false });
  useEffect(() => {
    let peak = window.scrollY;
    let hidden = false;
    const onScroll = () => {
      const y = window.scrollY;
      const jump = takeJump();
      hidden = barHidden(hidden, peak, y, ref.current?.offsetHeight ?? 0, jump);
      peak = nextPeak(hidden, peak, y, jump);
      setState((s) => (s.scrolled === y > 0 && s.hidden === hidden ? s : { scrolled: y > 0, hidden }));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    // A jump that did not move the page leaves its mark; real input clears it so the next user scroll counts.
    const inputs = ["wheel", "touchstart", "keydown"] as const;
    inputs.forEach((e) => window.addEventListener(e, takeJump, { passive: true }));
    return () => {
      window.removeEventListener("scroll", onScroll);
      inputs.forEach((e) => window.removeEventListener(e, takeJump));
    };
  }, [ref]);
  return state;
}

/** Shared top bar: app name left, nav and theme toggle right (spec section 4). Sticky; on narrow screens, where it wraps to
 *  several lines, it slides away while scrolling down and returns on scroll up or when keyboard focus enters it. */
export function TopBar({ route }: { route: Route }) {
  const ref = useRef<HTMLElement>(null);
  const { scrolled, hidden } = useBarScroll(ref);
  const [focused, setFocused] = useState(false);
  return (
    <header
      ref={ref}
      onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
      className={`sticky top-0 z-30 -mx-4 mb-9 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b bg-ground px-4 py-3 transition-transform md:h-16 ${
        scrolled ? "border-border" : "border-transparent"
      } ${hidden && !focused ? "max-md:-translate-y-full" : ""}`}
    >
      <a href="#/" onClick={toTop} className="rounded-sm font-semibold text-text no-underline">
        Interview Quest
      </a>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <nav aria-label="Main">
          <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0">
            {NAV.map((item) => {
              const current = route.name === item.name;
              return (
                <li key={item.name}>
                  <a
                    href={item.href}
                    onClick={toTop}
                    aria-current={current ? "page" : undefined}
                    className={current ? "rounded-sm font-semibold text-text no-underline" : IDLE_LINK}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
            <li>
              <a
                href={FEEDBACK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={IDLE_LINK}
              >
                Feedback<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </nav>
        <SyncLink />
        <ThemeToggle />
      </div>
    </header>
  );
}

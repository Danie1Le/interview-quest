import type { Route } from "../router";
import { setTheme, useTheme } from "../theme";
import { MoonIcon, SunIcon } from "./icons";

const NAV = [
  { name: "today", href: "#/", label: "Today" },
  { name: "roadmap", href: "#/roadmap", label: "Roadmap" },
  { name: "neetcode", href: "#/neetcode", label: "NeetCode" },
  { name: "whiteboard", href: "#/whiteboard", label: "Whiteboard" },
  { name: "backup", href: "#/backup", label: "Backup" },
] as const;

/** New Issue on the public repo with the title pre-filled, so a student can report a bug or suggest a Lesson. */
const FEEDBACK_URL = "https://github.com/Danie1Le/interview-quest/issues/new?title=Feedback%3A%20";

/** Nav link in its idle (non-current) state; the Feedback link shares it. */
const IDLE_LINK = "rounded-sm text-muted no-underline hover:text-text";

/** Sun in dark theme (switch to light), moon in light theme (switch to dark). Remembered per browser. */
function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-control-border bg-transparent text-text"
    >
      {theme === "dark" ? <SunIcon className="size-[18px]" /> : <MoonIcon className="size-[18px]" />}
    </button>
  );
}

/** Shared top bar: app name left, nav and theme toggle right (spec section 4). */
export function TopBar({ route }: { route: Route }) {
  return (
    <header className="mb-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <a href="#/" className="rounded-sm font-semibold text-text no-underline">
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
                Feedback
              </a>
            </li>
          </ul>
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}

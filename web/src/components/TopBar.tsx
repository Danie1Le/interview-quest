import type { Route } from "../router";
import { useTheme } from "../theme";
import { switchTheme } from "../themeTransition";
import { MoonIcon, SunIcon } from "./icons";
import { useSync } from "../syncSession";
import { STATUS_TEXT, type SyncStatus } from "../logic/syncEngine";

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
      <a href="#/backup" className={IDLE_LINK}>
        Sync
      </a>
    );
  const label = `Sync: ${STATUS_TEXT[status]}`;
  return (
    <a href="#/backup" aria-label={label} title={label} className="inline-flex size-10 items-center justify-center rounded-full">
      <span className={`size-2.5 rounded-full ${DOT[status]}`} />
    </a>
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
        <SyncLink />
        <ThemeToggle />
      </div>
    </header>
  );
}

import type { Route } from "../router";

const NAV = [
  { name: "today", href: "#/", label: "Today" },
  { name: "roadmap", href: "#/roadmap", label: "Roadmap" },
  { name: "neetcode", href: "#/neetcode", label: "NeetCode" },
  { name: "backup", href: "#/backup", label: "Backup" },
] as const;

/** Shared top bar: app name left, nav right (spec section 4). */
export function TopBar({ route }: { route: Route }) {
  return (
    <header className="mb-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <a href="#/" className="rounded-sm font-semibold text-text no-underline">
        Interview Quest
      </a>
      <nav aria-label="Main">
        <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0">
          {NAV.map((item) => {
            const current = route.name === item.name;
            return (
              <li key={item.name}>
                <a
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={
                    "rounded-sm no-underline " +
                    (current ? "font-semibold text-text" : "text-muted hover:text-text")
                  }
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}

import { markJump } from "../../logic/scrollChrome";
import type { SectionRef } from "../../logic/lessonPage";

/** Id of a section's h2, the target of its strip link. */
export const sectionId = (key: string) => `sec-${key}`;

/** Move to a section heading and focus it, so keyboard users continue from there. */
export function jumpTo(key: string): void {
  const h = document.getElementById(sectionId(key));
  if (!h) return;
  markJump();
  h.scrollIntoView({ block: "start" });
  h.focus({ preventScroll: true });
}

/**
 * Sticky section strip (spec 4.2 item 2): one segment per section, filled up to and
 * including the current one. Links keep the Lesson's own hash route as `href`, because
 * a `#sec-...` hash would leave the hash router; the click jumps within the page.
 */
export function SectionStrip({ lessonId, sections, current }: { lessonId: string; sections: readonly SectionRef[]; current: number }) {
  return (
    <nav aria-label="Lesson sections" className="sticky top-0 z-10 -mx-1 mb-6 md:top-16 bg-ground px-1">
      <ol className="m-0 flex list-none gap-[6px] p-0">
        {sections.map((s, i) => (
          <li key={s.key} className="flex-1">
            <a
              href={`#/lesson/${encodeURIComponent(lessonId)}`}
              aria-current={i === current ? "location" : undefined}
              title={s.title}
              onClick={(e) => {
                e.preventDefault();
                jumpTo(s.key);
              }}
              className="block rounded-sm py-3"
            >
              <span className="sr-only">{s.title}</span>
              <span aria-hidden="true" className={`block h-1 rounded-[2px] ${i <= current ? "bg-accent" : "bg-track"}`} />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

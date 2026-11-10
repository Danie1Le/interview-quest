import { useId } from "react";
import type { Lesson } from "../../content/lessons";
import { ROADMAP } from "../../content/roadmap";
import { SECTION_LABEL, sectionPills, type NextView } from "../../logic/today";
import { label, link, panel, primary } from "./ui";

/** Row 1, 8 columns: the next Lesson, or the "nothing next" states (spec 4.1). */
export function NextLessonPanel({ view }: { view: NextView<Lesson> }) {
  const id = useId();
  const cls = `${panel} col-span-12 min-[820px]:col-span-8`;

  if (view.kind !== "next") {
    const text =
      view.kind === "none-written"
        ? "No Lessons written yet."
        : view.kind === "written-done"
          ? `All ${view.written} written Lessons done. ${view.more} more coming.`
          : "Roadmap complete. Re-read any Lesson from the Roadmap.";
    return (
      <section aria-labelledby={id} className={cls}>
        <h2 id={id} className={label}>
          Next lesson
        </h2>
        <p className="m-0 font-serif text-[30px] leading-[1.2]">{text}</p>
        {view.kind !== "none-written" && (
          <p className="mt-4 mb-0">
            <a href="#/roadmap" className={link}>
              Open the Roadmap
            </a>
          </p>
        )}
      </section>
    );
  }

  const { lesson, resume } = view;
  const stage = ROADMAP.stages.find((s) => s.n === lesson.stage);
  return (
    <section aria-labelledby={id} className={cls}>
      <h2 id={id} className={label}>
        Next lesson · Stage {lesson.stage}
        {stage ? `, ${stage.title}` : ""}
      </h2>
      <h3 className="mt-1 mb-2 font-serif text-[30px] leading-[1.2] font-normal">{lesson.title}</h3>
      <p className="m-0 text-muted">{lesson.summary}</p>
      <ol aria-label="Sections" className="mt-5 mb-6 flex list-none flex-wrap gap-2 p-0">
        {sectionPills(lesson.kind).map((s) => (
          <li key={s} className="rounded-full bg-ground px-3 py-1 text-[12px] text-muted">
            {s}
          </li>
        ))}
      </ol>
      <a href={`#/lesson/${encodeURIComponent(lesson.id)}`} className={`${primary} tabular-nums`}>
        {resume ? `Resume lesson · ${SECTION_LABEL[resume]}` : `Start lesson · ${lesson.minutes} min`}
      </a>
    </section>
  );
}

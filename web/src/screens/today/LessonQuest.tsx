import type { Lesson } from "../../content/lessons";
import { ROADMAP } from "../../content/roadmap";
import type { Quest } from "../../logic/game";
import { SECTION_LABEL, lessonHeading, sectionPills, type NextView } from "../../logic/today";
import { BookIcon, CrownIcon, DiamondIcon } from "../../components/icons";
import { QuestCard } from "./QuestCard";
import { link, pill, primary, secondary } from "./ui";

const lessonHref = (l: Lesson) => `#/lesson/${encodeURIComponent(l.id)}`;

function stageLabel(l: Lesson): string {
  const stage = ROADMAP.stages.find((s) => s.n === l.stage);
  return `Lesson quest · Stage ${l.stage}${stage ? `, ${stage.title}` : ""}`;
}

/** "Mini-boss" for a design Lesson, "Final boss" for the mock interview. */
function BossTag({ l }: { l: Lesson }) {
  if (l.kind === "concept") return null;
  const Icon = l.kind === "mock" ? CrownIcon : DiamondIcon;
  return (
    <span className={`${pill} mt-2 inline-flex items-center gap-1.5 self-start`}>
      <Icon className="size-3" />
      {l.kind === "mock" ? "Final boss" : "Mini-boss"}
    </span>
  );
}

/** Lesson quest (spec 4.1 Next Lesson states): the next Lesson, the Lesson cleared today, or nothing next. */
export function LessonQuest({ quest, view }: { quest: Quest<Lesson>; view: NextView<Lesson> }) {
  // Cleared today: name the Lesson finished, offer the next one.
  if (quest.status === "done" && quest.lesson) {
    const l = quest.lesson;
    return (
      <QuestCard
        quest={quest}
        Icon={BookIcon}
        label={stageLabel(l)}
        heading={`Lesson ${l.order}: ${l.title}`}
        status="Cleared"
        actions={
          view.kind === "next" && (
            <a href={lessonHref(view.lesson)} className={`${secondary} tabular-nums`}>
              Keep going · Lesson {view.lesson.order}
            </a>
          )
        }
      >
        <p className="m-0 text-muted">Lesson done today.</p>
      </QuestCard>
    );
  }

  if (view.kind !== "next") {
    const text =
      view.kind === "none-written"
        ? "Lessons appear here once they are written."
        : view.kind === "written-done"
          ? `${view.more} more coming.`
          : "Roadmap complete. Re-read any Lesson from the Roadmap.";
    return (
      <QuestCard quest={quest} Icon={BookIcon} label="Lesson quest" heading={lessonHeading(view)} status="Free clear">
        <p className="m-0 text-muted">{text}</p>
        {view.kind !== "none-written" && (
          <p className="mt-3 mb-0">
            <a href="#/roadmap" className={link}>
              Open the Roadmap
            </a>
          </p>
        )}
      </QuestCard>
    );
  }

  const { lesson, resume } = view;
  return (
    <QuestCard
      quest={quest}
      Icon={BookIcon}
      label={stageLabel(lesson)}
      heading={lessonHeading(view)}
      status={resume ? "In progress" : "Not started"}
      actions={
        <a href={lessonHref(lesson)} className={`${primary} tabular-nums`}>
          {resume ? `Resume lesson · ${SECTION_LABEL[resume]}` : `Start lesson · ${lesson.minutes} min`}
        </a>
      }
    >
      <p className="m-0 text-muted">{lesson.summary}</p>
      <BossTag l={lesson} />
      <ol aria-label="Sections" className="mt-4 mb-0 flex list-none flex-wrap gap-1.5 p-0">
        {sectionPills(lesson.kind).map((s) => (
          <li key={s} className="rounded-full bg-ground px-2.5 py-0.5 text-[12px] text-muted">
            {s}
          </li>
        ))}
      </ol>
    </QuestCard>
  );
}

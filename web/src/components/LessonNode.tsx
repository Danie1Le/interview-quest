import type { RoadmapLesson } from "../content/roadmap";
import { lessonById } from "../content/lessons";
import type { NodeStatus } from "../logic/roadmap-node";

const CIRCLE =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-medium tabular-nums";

function Node({ status, n, ring }: { status: NodeStatus; n: number; ring: boolean }) {
  if (status === "done") {
    return (
      <span aria-hidden="true" className={`${CIRCLE} bg-text text-on-ink`}>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7.5l2.8 2.8L11 4.5" />
        </svg>
      </span>
    );
  }
  const look =
    status === "unwritten"
      ? "border border-border text-muted"
      : ring
        ? "border-2 border-accent text-text"
        : "border border-control-border text-text";
  return (
    <span aria-hidden="true" className={`${CIRCLE} ${look}`}>
      {n}
    </span>
  );
}

const PILL = "rounded-full bg-ground px-2 py-0.5 text-xs text-muted";

/**
 * One Roadmap row: node, title (link when written), kind and state tags, minutes.
 * `ring` marks the one next Lesson, even when it shows Resume.
 */
export function LessonNode({ lesson, status, ring }: { lesson: RoadmapLesson; status: NodeStatus; ring: boolean }) {
  const written = lessonById(lesson.id);
  const unwritten = status === "unwritten";
  // State lives inside the link name so it is announced when tabbing (spec 4.4).
  const stateText = status === "done" ? "done" : status === "resume" ? "resume" : ring && status === "next" ? "next" : "";
  return (
    <li className="flex items-center gap-3 border-t border-border py-3 first:border-t-0">
      <Node status={status} n={lesson.order} ring={ring} />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        {unwritten ? (
          <span className="text-muted">
            <span className="sr-only">Lesson {lesson.order}: </span>
            {lesson.title}
          </span>
        ) : (
          <a
            href={`#/lesson/${encodeURIComponent(lesson.id)}`}
            className="rounded-sm font-medium text-text no-underline hover:underline"
          >
            <span className="sr-only">Lesson {lesson.order}: </span>
            {lesson.title}
            {stateText && <span className="sr-only">, {stateText}</span>}
          </a>
        )}
        {ring && status === "next" && <span aria-hidden="true" className={PILL}>Next</span>}
        {status === "resume" && <span aria-hidden="true" className={PILL}>Resume</span>}
        {written && written.kind !== "concept" && <span className={PILL}>{written.kind === "mock" ? "Mock" : "Design"}</span>}
        {unwritten && <span className={PILL}>Not written yet</span>}
      </div>
      {written && <span className="shrink-0 text-[13px] text-muted tabular-nums">{written.minutes} min</span>}
    </li>
  );
}

import { useEffect, useRef } from "react";
import { ROADMAP } from "../content/roadmap";
import { lessons } from "../content/lessons";
import { LessonNode } from "../components/LessonNode";
import { nodeStatus } from "../logic/roadmap-node";
import { useToday } from "../hooks/useToday";
import { useAppState } from "../StateProvider";
import { isDone, nextLesson } from "../logic/lesson";
import { TOTAL_LESSONS, paceLine } from "../logic/pace";

export function Roadmap() {
  const { state } = useAppState();
  const today = useToday();
  const next = nextLesson(state, lessons);
  const nextId = next?.id ?? null;
  const nextStage = next?.stage ?? null;
  const done = ROADMAP.lessons.filter((l) => isDone(state, l.id)).length;
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Bring the Stage with the next Lesson into view once, on open (no scroll when already visible).
  useEffect(() => {
    stageRef.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, []);

  return (
    <section aria-labelledby="roadmap-h1">
      <h1 id="roadmap-h1" className="text-[28px] leading-[1.2] font-semibold">
        Roadmap
      </h1>
      <p className="mt-2 mb-8 text-muted tabular-nums">
        {done} of {TOTAL_LESSONS} Lessons done. {paceLine(state, today)}
      </p>
      <div className="grid gap-4 min-[820px]:grid-cols-2">
        {ROADMAP.stages.map((stage) => {
          const k = stage.lessons.filter((l) => isDone(state, l.id)).length;
          const headId = `roadmap-stage-${stage.n}`;
          return (
            <div
              key={stage.n}
              ref={stage.n === nextStage ? stageRef : undefined}
              className="scroll-mt-4 rounded-panel bg-surface p-6"
            >
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 id={headId} className="m-0 text-[15px] font-semibold">
                  Stage {stage.n} · {stage.title}
                </h2>
                <span className="text-[13px] text-muted tabular-nums">
                  {k} of {stage.lessons.length}
                </span>
              </div>
              <ol role="list" className="m-0 list-none p-0">
                {stage.lessons.map((l) => (
                  <LessonNode key={l.id} lesson={l} status={nodeStatus(state, l, nextId)} ring={l.id === nextId} />
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}

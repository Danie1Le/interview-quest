import { useRef, type MouseEvent } from "react";
import { useAppState } from "../../StateProvider";
import { lessons } from "../../content/lessons";
import { dayOf, type Day } from "../../logic/dates";
import type { Quest, StepNode, Week } from "../../logic/game";
import { openRecall } from "../../logic/lesson";
import { stepWhen } from "../../logic/today";
import { boardHref, tick } from "../../logic/videoPlan";
import { href } from "../../router";
import { PlayIcon } from "../../components/icons";
import type { WithUndo } from "../../components/Undo";
import { QuestCard } from "./QuestCard";
import { KindTag, StepLinks } from "./StepParts";
import { link, primary, secondary } from "../../components/ui";

/** Kind tag, date and links of one Step, then its buttons: Open whiteboard and Mark done, or Mark watched. */
function StepBody({
  n,
  today,
  onTick,
  onGo,
}: {
  n: StepNode;
  today: Day;
  onTick: (n: StepNode) => void;
  onGo?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const board = boardHref(n);
  return (
    <>
      <p className="m-0 flex flex-wrap items-center gap-2 text-[13px] text-muted tabular-nums">
        <KindTag step={n} />
        {stepWhen(n.date, today)}
      </p>
      <div className="mt-3">
        <StepLinks step={n} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {board && (
          <a href={board} className={secondary} onClick={onGo}>
            Open whiteboard
          </a>
        )}
        <button type="button" className={primary} onClick={() => onTick(n)}>
          {board ? "Mark done" : "Mark watched"}
        </button>
      </div>
    </>
  );
}

/**
 * Step quest (spec 4.1): the next Step by the learner's dates, the Step done today, or the Video plan done.
 * `onGo` sees clicks on Open whiteboard (the office walks to the whiteboard first).
 */
export function StepQuest({
  quest,
  weeks,
  today,
  withUndo,
  onGo,
}: {
  quest: Quest;
  weeks: Week[];
  today: Day;
  withUndo: WithUndo;
  onGo?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const { state } = useAppState();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nodes = weeks.flatMap((w) => w.nodes);
  const next = nodes.find((x) => x.here);

  const onTick = (n: StepNode) => {
    withUndo("videos", n.id, (s) => tick(s, n.id, dayOf(new Date())), `Step ${n.order} done.`, () => headingRef.current);
    headingRef.current?.focus(); // the button is gone
  };

  const n = nodes.find((x) => x.id === quest.step?.id);
  if (!n || quest.status === "free") {
    return (
      <QuestCard quest={quest} Icon={PlayIcon} label="Step quest" heading="All main Steps done" headingRef={headingRef} status="Free clear">
        <p className="m-0 text-muted">
          {n ? "Main plan complete. The extras are optional." : "Video plan complete."} Open any Lesson from System Design to re-read it.
        </p>
        {n && (
          <section aria-label={`Optional extra: Step ${n.order}`} className="mt-4 border-t border-border pt-4">
            <p className="m-0 mb-2 font-medium tabular-nums">
              Optional · Step {n.order}: {n.title}
            </p>
            <StepBody n={n} today={today} onTick={onTick} onGo={onGo} />
          </section>
        )}
        <p className="mt-3 mb-0">
          <a href="#/roadmap" className={link}>
            Open System Design
          </a>
        </p>
      </QuestCard>
    );
  }

  const week = weeks.find((w) => w.nodes.includes(n))!.n;
  const done = quest.status === "done";
  // Only for a Step marked watched, not a design or redo Step. Optional reading: no Quest waits for it.
  const recall = done && !boardHref(n) ? openRecall(state, lessons, n.lessons) : null;
  return (
    <QuestCard
      quest={quest}
      Icon={PlayIcon}
      label={`Step quest · Week ${week}`}
      heading={`Step ${n.order}: ${n.title}`}
      headingRef={headingRef}
      status={done ? "Cleared" : "Not started"}
    >
      {done ? (
        <>
          <p className="m-0 text-muted">Step done today.{next ? "" : " Video plan complete."}</p>
          {recall && (
            <p className="mt-2 mb-0 text-muted">
              Optional ·{" "}
              <a href={href({ name: "lesson", id: recall.id, recall: true })} className={link}>
                Recall check: {recall.title}
              </a>
            </p>
          )}
          {next && (
            <section aria-label={`Keep going: Step ${next.order}`} className="mt-4 border-t border-border pt-4">
              <p className="m-0 mb-2 font-medium tabular-nums">
                Keep going · Step {next.order}: {next.title}
              </p>
              <StepBody n={next} today={today} onTick={onTick} onGo={onGo} />
            </section>
          )}
        </>
      ) : (
        <StepBody n={n} today={today} onTick={onTick} onGo={onGo} />
      )}
    </QuestCard>
  );
}

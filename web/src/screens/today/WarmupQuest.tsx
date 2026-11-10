import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { Lesson } from "../../content/lessons";
import type { Quest } from "../../logic/game";
import { warmupMinutes } from "../../logic/warmup";
import { formatDay, plural, type WarmupView } from "../../logic/today";
import { BoltIcon } from "../../components/icons";
import { href } from "../../router";
import { QuestCard } from "./QuestCard";
import { secondary, textBtn } from "./ui";

function statusText(quest: Quest<Lesson>): string {
  switch (quest.status) {
    case "done":
      return "Cleared";
    case "free":
      return "Nothing due: free clear";
    case "skipped":
      return "Skipped today";
    case "todo":
      return `${quest.progress.done} of ${quest.progress.total} answered`;
  }
}

/** Warm-up quest (spec 4.1 Warm-up states): due questions with Do warm-up / Skip today, or the done, empty, skipped states.
 * `onGo` sees clicks on the links to the Warm-up (the office walks to the flashcard corner first). */
export function WarmupQuest({
  quest,
  view,
  onSkip,
  onUnskip,
  onGo,
}: {
  quest: Quest<Lesson>;
  view: WarmupView<Lesson>;
  onSkip: () => void;
  onUnskip: () => void;
  onGo?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const doNowRef = useRef<HTMLAnchorElement>(null);
  const [skippedHere, setSkippedHere] = useState(false);
  // Skip today removes its own button: keep focus on the card's next control.
  useEffect(() => {
    if (skippedHere && view.kind === "skipped") {
      doNowRef.current?.focus();
      setSkippedHere(false);
    }
  }, [skippedHere, view.kind]);

  const card = (body: ReactNode, actions?: ReactNode) => (
    <QuestCard quest={quest} Icon={BoltIcon} label="Warm-up quest" heading="Warm-up" status={statusText(quest)} actions={actions}>
      {body}
    </QuestCard>
  );

  if (view.kind === "skipped") {
    return card(
      <p className="m-0 text-muted tabular-nums">Warm-up skipped. {plural(view.count, "question")} still due.</p>,
      <a
        ref={doNowRef}
        href={href({ name: "warmup" })}
        className={secondary}
        onClick={(e) => {
          onUnskip();
          onGo?.(e);
        }}
      >
        Do it now
      </a>,
    );
  }

  if (view.kind !== "due") {
    const text =
      view.kind === "never"
        ? "Nothing to warm up yet. Questions you miss in a Recall check come back here."
        : view.kind === "empty"
          ? "Nothing due today."
          : view.next
            ? `Warm-up done. Next due ${formatDay(view.next)}.`
            : "Warm-up done.";
    return card(<p className="m-0 text-muted tabular-nums">{text}</p>);
  }

  const n = view.items.length;
  return card(
    <>
      <p className="m-0 text-muted tabular-nums">
        {plural(n, "question")} · {warmupMinutes(n)} min
      </p>
      <ul className="mt-3 mb-0 list-none p-0 text-[14px]">
        {view.items.map((item) => (
          <li key={item.key} className="border-t border-border py-2 first:border-t-0">
            <div dangerouslySetInnerHTML={{ __html: item.question.q }} />
            <div className="text-[12px] text-muted">from {item.lesson.title}</div>
          </li>
        ))}
      </ul>
    </>,
    <>
      <a href={href({ name: "warmup" })} className={secondary} onClick={onGo}>
        Do warm-up
      </a>
      <button
        type="button"
        className={textBtn}
        onClick={() => {
          onSkip();
          setSkippedHere(true);
        }}
      >
        Skip today
      </button>
    </>,
  );
}

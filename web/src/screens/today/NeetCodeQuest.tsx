import { useRef } from "react";
import { useAppState, useStore } from "../../StateProvider";
import { dayOf, type Day } from "../../logic/dates";
import { XP_RULES, type Quest } from "../../logic/game";
import { hasNoProgress } from "../../logic/today";
import { href } from "../../router";
import { currentList, markReviewed, reviewedNotShaky, reviewQueue, todayPicks } from "../../logic/neetcode";
import { canShaky, setShaky, setSolved, solvedCount } from "../../logic/neetcode-list";
import { DIFFICULTY_NAME, type Problem } from "../../data/neetcode";
import { CodeIcon } from "../../components/icons";
import { ShakyButton } from "../../components/ShakyButton";
import type { WithUndo } from "../../components/Undo";
import type { StateV2 } from "../../logic/state";
import { QuestCard } from "./QuestCard";
import { link, pill, secondary } from "../../components/ui";

function ProblemLink({ p }: { p: Problem }) {
  return (
    <a href={p.url} target="_blank" rel="noopener noreferrer" className={link}>
      {p.name}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function statusText(quest: Quest, listName: string): string {
  switch (quest.status) {
    case "done":
      return "Cleared";
    case "free":
      return `${listName} complete: free clear`;
    case "skipped":
    case "todo":
      return `${quest.progress.done} of ${quest.progress.total} solved today`;
  }
}

const row = "border-t border-border py-2.5 first:border-t-0";

/** NeetCode quest (spec 4.1, rule 6.4): today's picks with Solved checkboxes, then Shaky reviews. */
export function NeetCodeQuest({
  quest,
  today,
  onStatus,
  withUndo,
}: {
  quest: Quest;
  today: Day;
  onStatus: (message: string) => void;
  withUndo: WithUndo;
}) {
  const store = useStore();
  const { state } = useAppState();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const list = currentList(state);
  const picks = todayPicks(state, today);
  const reviews = reviewQueue(state, today);
  const solved = solvedCount(list, state);

  const review = (p: Problem, mark: typeof markReviewed, status: string) => {
    store.update((s) => mark(s, p.slug, dayOf(new Date())));
    onStatus(status);
    headingRef.current?.focus(); // the row and its button are gone
  };

  return (
    <QuestCard
      quest={quest}
      Icon={CodeIcon}
      label={`NeetCode quest · 60 min · ${list.name}`}
      heading="NeetCode"
      headingRef={headingRef}
      status={statusText(quest, list.name)}
    >
      {picks.length === 0 ? (
        <p className="m-0 text-muted tabular-nums">All {list.problems.length} solved.</p>
      ) : (
        <ul className="mt-1 mb-0 list-none p-0">
          {picks.map((p) => (
            <li key={p.slug} className={`${row} flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5`}>
              <ProblemLink p={p} />
              <span className="flex flex-wrap items-center gap-2">
                <span className={pill}>
                  {DIFFICULTY_NAME[p.difficulty]} · {p.category}
                </span>
                <span className="text-[12px] font-semibold text-xp tabular-nums">+{XP_RULES.solve[p.difficulty]}</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[13px]">
                  <input
                    id={`solved-${p.slug}`}
                    type="checkbox"
                    className="size-4 cursor-pointer accent-[var(--text)]"
                    checked={state.solved[p.slug] !== undefined}
                    aria-label={`Solved: ${p.name}`}
                    onChange={(e) => {
                      const on = e.currentTarget.checked;
                      const change = (s: StateV2) => setSolved(s, p.slug, on, dayOf(new Date()));
                      if (on) return store.update(change);
                      const back = () => document.getElementById(`solved-${p.slug}`) ?? headingRef.current;
                      withUndo("solved", p.slug, change, `${p.name} unticked.`, back);
                    }}
                  />
                  Solved
                </label>
                <ShakyButton
                  name={p.name}
                  shaky={!!state.shaky[p.slug]}
                  canShaky={canShaky(state, p.slug)}
                  onShaky={(v) => store.update((s) => setShaky(s, p.slug, v))}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {reviews.length > 0 && (
        <>
          <h3 className="mt-4 mb-1 text-[13px] font-normal text-muted">Review</h3>
          <ul className="m-0 list-none p-0">
            {reviews.map((p) => (
              <li key={p.slug} className={`${row} flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5`}>
                <ProblemLink p={p} />
                <span className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={secondary}
                    aria-label={`Reviewed: ${p.name}`}
                    onClick={() => review(p, markReviewed, `Reviewed ${p.name}.`)}
                  >
                    Reviewed
                  </button>
                  <ShakyButton
                    name={p.name}
                    shaky
                    canShaky
                    onShaky={() => review(p, reviewedNotShaky, `Reviewed ${p.name}. No longer Shaky.`)}
                  />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {hasNoProgress(state) ? (
        <p className="mt-3 mb-0 text-[13px] text-muted">
          Already practising?{" "}
          <a href={href({ name: "neetcode", import: true })} className={link}>
            Import solved problems
          </a>{" "}
          or{" "}
          <a href={href({ name: "neetcode" })} className={link}>
            change list
          </a>
          .
        </p>
      ) : (
        picks.length > 0 && (
          <p className="mt-3 mb-0 text-[13px] text-muted tabular-nums">
            {solved} of {list.problems.length} solved
          </p>
        )
      )}
    </QuestCard>
  );
}

import { useId, useRef } from "react";
import { useAppState, useStore } from "../../StateProvider";
import type { Day } from "../../logic/dates";
import { currentPhase, markReviewed, reviewQueue, todayPicks } from "../../logic/neetcode";
import { setSolved } from "../../logic/neetcode-list";
import { DIFFICULTY_NAME, type Problem } from "../../data/neetcode";
import { label, link, pill, row, secondary } from "./ui";

function ProblemLink({ p }: { p: Problem }) {
  return (
    <a href={p.url} target="_blank" rel="noopener noreferrer" className={link}>
      {p.name}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** Row 2, 6 columns: today's NeetCode picks and Shaky reviews (spec 4.1, rule 6.4). */
export function NeetCodePanel({ today, onStatus }: { today: Day; onStatus: (message: string) => void }) {
  const store = useStore();
  const { state } = useAppState();
  const id = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const phase = currentPhase(state);
  const done = state.solved[phase.id];
  const picks = todayPicks(state, today);
  const reviews = reviewQueue(state, today);
  const solved = phase.problems.filter((p) => done[p.slug]).length;

  const review = (p: Problem) => {
    store.update((s) => markReviewed(s, p.slug, today));
    onStatus(`Reviewed ${p.name}.`);
    headingRef.current?.focus(); // the row and its button are gone
  };

  return (
    <section aria-labelledby={id} className="col-span-12 rounded-panel bg-surface p-6 min-[820px]:col-span-6">
      <h2 id={id} ref={headingRef} tabIndex={-1} className={`${label} tabular-nums`}>
        NeetCode today · 60 min · {phase.name}
      </h2>
      {picks.length === 0 ? (
        <p className="m-0 tabular-nums">All {phase.problems.length} solved.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {picks.map((p) => (
            <li key={p.slug} className={`${row} flex flex-wrap items-center justify-between gap-x-4 gap-y-2`}>
              <ProblemLink p={p} />
              <span className="flex flex-wrap items-center gap-3">
                <span className={pill}>
                  {DIFFICULTY_NAME[p.difficulty]} · {p.category}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    className="size-4 cursor-pointer accent-[var(--text)]"
                    checked={done[p.slug] !== undefined}
                    aria-label={`Solved: ${p.name}`}
                    onChange={(e) => {
                      const on = e.currentTarget.checked;
                      store.update((s) => setSolved(s, phase.id, p.slug, on, today));
                    }}
                  />
                  Solved
                </label>
              </span>
            </li>
          ))}
        </ul>
      )}
      {reviews.length > 0 && (
        <>
          <h3 className="mt-5 mb-1 text-[13px] font-normal text-muted">Review</h3>
          <ul className="m-0 list-none p-0">
            {reviews.map((p) => (
              <li key={p.slug} className={`${row} flex flex-wrap items-center justify-between gap-x-4 gap-y-2`}>
                <ProblemLink p={p} />
                <button
                  type="button"
                  className={secondary}
                  aria-label={`Reviewed: ${p.name}`}
                  onClick={() => review(p)}
                >
                  Reviewed
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {picks.length > 0 && (
        <p className="mt-3 mb-0 text-[13px] text-muted tabular-nums">
          {solved} of {phase.problems.length} solved
        </p>
      )}
    </section>
  );
}

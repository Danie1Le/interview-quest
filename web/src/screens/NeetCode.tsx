import { useEffect, useRef, useState } from "react";
import { useAppState, useStore } from "../StateProvider";
import { dayOf } from "../logic/dates";
import { currentPhase, markReviewed, reviewQueue, todayPicks } from "../logic/neetcode";
import { groupByCategory, setShaky, setSolved, solvedCount } from "../logic/neetcode-list";
import { PHASES, type PhaseId, type Problem } from "../data/neetcode";
import { ProblemRow } from "../components/ProblemRow";

export function NeetCode() {
  const { state } = useAppState();
  const store = useStore();
  const today = dayOf(new Date());
  const current = currentPhase(state);
  const [chosen, setChosen] = useState<PhaseId>(() => current.id);
  const phase = PHASES.find((p) => p.id === chosen) ?? current;
  const todayHeading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef<string | null>(null);

  const picks = todayPicks(state, today);
  const reviews = reviewQueue(state, today);
  const groups = groupByCategory(phase, state);
  const solved = solvedCount(phase, state);

  // After unticking a Today row removes it, keep keyboard focus: next row, else the Today heading.
  useEffect(() => {
    const id = focusNext.current;
    if (id === null) return;
    focusNext.current = null;
    (id ? document.getElementById(id) : null) ?? todayHeading.current?.focus();
  }, [picks.length]);

  const row = (p: Problem, ph: PhaseId, idPrefix: string) => (
    <ProblemRow
      key={p.slug}
      problem={p}
      phase={ph}
      idPrefix={idPrefix}
      solved={state.solved[ph][p.slug]}
      shaky={!!state.shaky[p.slug]}
      canShaky={!!state.solved.p1[p.slug] || !!state.solved.p2[p.slug]}
      onSolved={(v) => {
        if (!v && idPrefix === "today") {
          const next = picks[picks.findIndex((x) => x.slug === p.slug) + 1];
          focusNext.current = next ? `today-${ph}-${next.slug}` : "";
        }
        store.update((s) => setSolved(s, ph, p.slug, v, today));
      }}
      onShaky={(v) => store.update((s) => setShaky(s, p.slug, v))}
    />
  );

  return (
    <section aria-labelledby="neetcode-h1">
      <h1 id="neetcode-h1" className="text-[28px] leading-[1.2] font-semibold tracking-[-0.01em]">
        NeetCode
      </h1>
      <p className="mt-1 text-muted tabular-nums">
        {phase.name} · {solved} of {phase.problems.length} solved
      </p>
      {solved === phase.problems.length && <p className="mt-2 font-medium">Phase complete.</p>}

      <div className="mt-6 flex flex-wrap gap-3" role="group" aria-label="Phase">
        {PHASES.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === phase.id}
            onClick={() => setChosen(p.id)}
            className={
              "h-10 cursor-pointer rounded-full border px-5 font-medium " +
              (p.id === phase.id ? "border-text bg-text text-on-ink" : "border-control-border bg-ground text-text")
            }
          >
            Phase {i + 1}
          </button>
        ))}
      </div>

      <div className="mt-8 rounded-panel bg-surface p-6">
        <h2 ref={todayHeading} tabIndex={-1} className="text-[22px] leading-[1.3] font-medium outline-none">
          Today
        </h2>
        <p className="text-[13px] text-muted">{current.name}</p>
        <ul className="m-0 mt-2 list-none p-0">{picks.map((p) => row(p, current.id, "today"))}</ul>
        {picks.length === 0 && <p className="mt-2 text-muted">Nothing left in this Phase.</p>}
        <h3 className="mt-6 text-[13px] font-semibold text-muted">Shaky reviews</h3>
        {reviews.length === 0 ? (
          <p className="mt-1 text-muted">Nothing due. Shaky problems come back 2 days after you solve them.</p>
        ) : (
          <ul className="m-0 mt-1 list-none p-0">
            {reviews.map((p) => (
              <li
                key={p.slug}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border py-3 first:border-t-0"
              >
                <span>{p.name}</span>
                <span className="flex items-center gap-3">
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${p.name} on neetcode.io`}
                    className="rounded-sm text-text underline underline-offset-2"
                  >
                    Open
                  </a>
                  <button
                    type="button"
                    onClick={() => store.update((s) => markReviewed(s, p.slug, today))}
                    aria-label={`Reviewed: ${p.name}`}
                    className="h-10 cursor-pointer rounded-full border border-control-border bg-ground px-5 font-medium text-text"
                  >
                    Reviewed
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {groups.map((g) => (
        <div key={g.category} className="mt-10">
          <h2 className="flex items-baseline justify-between gap-4 text-[22px] leading-[1.3] font-medium">
            <span>{g.category}</span>
            <span className="text-[13px] font-normal text-muted tabular-nums">
              {g.solved} of {g.problems.length}
            </span>
          </h2>
          <ul className="m-0 mt-2 list-none p-0">{g.problems.map((p) => row(p, phase.id, "list"))}</ul>
        </div>
      ))}
    </section>
  );
}

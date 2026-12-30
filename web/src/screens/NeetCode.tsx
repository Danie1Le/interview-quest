import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useAppState, useStore } from "../StateProvider";
import { useToday } from "../hooks/useToday";
import { dayOf } from "../logic/dates";
import { currentList, finishDay, markReviewed, reviewedNotShaky, reviewQueue, todayPicks } from "../logic/neetcode";
import {
  canShaky,
  groupByCategory,
  markSolvedBefore,
  parseSolvedList,
  setShaky,
  setSolved,
  solvedCount,
  unmarked,
} from "../logic/neetcode-list";
import { formatDate, plural } from "../logic/today";
import type { StateV2 } from "../logic/state";
import { LISTS, type Problem } from "../data/neetcode";
import { ShakyButton } from "../components/ShakyButton";
import { ProblemRow } from "../components/ProblemRow";
import { useUndo } from "../components/Undo";
import { panel, primary } from "../components/ui";

/** Unknown lines shown before "and N more". */
const UNKNOWN_SHOWN = 10;
/** Paste cap: far above 150 problem links, small enough that parsing per keystroke stays instant. */
const MAX_PASTE = 20_000;

/** Paste box that marks problems solved before the app (spec 4.5), collapsed until opened. `ready`: open, with the focus in the box. */
function ImportSolved({ ready }: { ready: boolean }) {
  const { state } = useAppState();
  const store = useStore();
  const id = useId();
  const [text, setText] = useState("");
  const [done, setDone] = useState("");
  const doneRef = useRef<HTMLParagraphElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (ready) boxRef.current?.focus();
  }, [ready]);
  const list = useMemo(() => parseSolvedList(text), [text]);
  const todo = unmarked(state, list.slugs);
  const already = list.slugs.length - todo.length;
  const shown = text.trim() !== "";

  return (
    <details open={ready} className={`mt-8 ${panel}`}>
      <summary className="cursor-pointer rounded-sm text-[22px] leading-[1.3] font-medium">Import solved problems</summary>
      <label htmlFor={id} className="mt-3 block">
        Problems you solved before the app, one per line: a neetcode.io link, a slug or a name.
      </label>
      <textarea
        ref={boxRef}
        id={id}
        rows={6}
        maxLength={MAX_PASTE}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setDone("");
        }}
        className="mt-2 block w-full rounded-card border border-control-border bg-ground p-3 text-text"
      />
      {/* Always mounted, so screen readers announce the counts as they change. */}
      <p aria-live="polite" className="mt-3 mb-0 tabular-nums">
        {shown && `${plural(list.slugs.length, "problem")} recognised · ${already} already solved`}
      </p>
      {shown && (
        <div className="tabular-nums">
          {list.unknown.length > 0 && (
            <>
              <p className="mt-2 mb-0 text-muted">Not recognised:</p>
              <ul className="mt-1 mb-0 list-disc pl-5 text-muted">
                {list.unknown.slice(0, UNKNOWN_SHOWN).map((line, i) => (
                  <li key={i} className="break-all">
                    {line}
                  </li>
                ))}
                {list.unknown.length > UNKNOWN_SHOWN && <li>and {list.unknown.length - UNKNOWN_SHOWN} more</li>}
              </ul>
            </>
          )}
          <button
            type="button"
            disabled={todo.length === 0}
            onClick={() => {
              store.update((s) => markSolvedBefore(s, list.slugs));
              setDone(`Marked ${todo.length} as solved before.`);
              setText("");
              doneRef.current?.focus(); // the button unmounts with the preview; keep focus in the panel
            }}
            className={`mt-4 ${primary} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Mark {todo.length} as solved before
          </button>
        </div>
      )}
      <p ref={doneRef} role="status" tabIndex={-1} className="mt-3 mb-0 min-h-[1.55em] outline-none">
        {done}
      </p>
    </details>
  );
}

/** `openImport`: the link on Today for a learner with no progress yet. */
export function NeetCode({ openImport = false }: { openImport?: boolean }) {
  const { state } = useAppState();
  const store = useStore();
  const today = useToday();
  const { withUndo, undoLine } = useUndo();
  const list = currentList(state);
  const todayHeading = useRef<HTMLHeadingElement>(null);
  /** The Today row just unticked, until the next render has placed the focus. */
  const unticked = useRef<{ slug: string; index: number } | null>(null);

  const picks = todayPicks(state, today);
  const reviews = reviewQueue(state, today);
  const groups = groupByCategory(list, state);
  const solved = solvedCount(list, state);
  const finishes = LISTS.flatMap((l) => {
    const day = finishDay(l.problems, state.solved, today);
    return day ? [`${l.name} around ${formatDate(day)}`] : [];
  });

  // After an untick in Today, keep keyboard focus: the same row if it stays, else the row now in its
  // place, else the Today heading. Runs on every render, so an untick never waits for a later change.
  useEffect(() => {
    const from = unticked.current;
    if (!from) return;
    unticked.current = null;
    const row = picks.find((p) => p.slug === from.slug) ?? picks[from.index];
    (row ? document.getElementById(`today-${row.slug}`) : todayHeading.current)?.focus();
  });

  // A review row and its button are gone after the click; keep keyboard focus on the Today heading.
  const review = (mark: typeof markReviewed, slug: string) => {
    store.update((s) => mark(s, slug, dayOf(new Date())));
    todayHeading.current?.focus();
  };

  const row = (p: Problem, idPrefix: string) => (
    <ProblemRow
      key={p.slug}
      problem={p}
      idPrefix={idPrefix}
      solved={state.solved[p.slug]}
      shaky={!!state.shaky[p.slug]}
      canShaky={canShaky(state, p.slug)}
      onSolved={(v) => {
        const change = (s: StateV2) => setSolved(s, p.slug, v, dayOf(new Date()));
        if (v) return store.update(change);
        if (idPrefix === "today") {
          unticked.current = { slug: p.slug, index: picks.findIndex((x) => x.slug === p.slug) };
        }
        const back = () => document.getElementById(`${idPrefix}-${p.slug}`) ?? todayHeading.current;
        withUndo("solved", p.slug, change, `${p.name} unticked.`, back);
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
        {list.name} · {solved} of {list.problems.length} solved
      </p>
      {solved === list.problems.length && <p className="mt-2 font-medium">{list.name} complete.</p>}

      {/* The picked list: Today's picks come from it. One solve counts in every list. */}
      <div className="mt-6 flex flex-wrap gap-3" role="group" aria-label="NeetCode list">
        {LISTS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l.id === list.id}
            onClick={() => store.update((s) => ({ ...s, list: l.id }))}
            className={
              "h-10 cursor-pointer rounded-full border px-5 font-medium " +
              (l.id === list.id ? "border-text bg-text text-on-ink" : "border-control-border bg-ground text-text")
            }
          >
            {l.name}
          </button>
        ))}
      </div>
      {finishes.length > 0 && (
        <p className="mt-3 mb-0 text-[13px] text-muted tabular-nums">
          Estimate if you solve each day's problems: {finishes.join(", ")}.
        </p>
      )}

      <div className="mt-8 rounded-panel bg-surface p-6">
        <h2 ref={todayHeading} tabIndex={-1} className="text-[22px] leading-[1.3] font-medium outline-none">
          Today
        </h2>
        <p className="text-[13px] text-muted">{list.name}</p>
        <ul className="m-0 mt-2 list-none p-0">{picks.map((p) => row(p, "today"))}</ul>
        {picks.length === 0 && <p className="mt-2 text-muted">Nothing left in {list.name}.</p>}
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
                <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${p.name} on neetcode.io (opens in a new tab)`}
                    className="rounded-sm text-text underline underline-offset-2"
                  >
                    Open
                  </a>
                  <button
                    type="button"
                    onClick={() => review(markReviewed, p.slug)}
                    aria-label={`Reviewed: ${p.name}`}
                    className="h-10 cursor-pointer rounded-full border border-control-border bg-ground px-5 font-medium text-text"
                  >
                    Reviewed
                  </button>
                  <ShakyButton name={p.name} shaky canShaky onShaky={() => review(reviewedNotShaky, p.slug)} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ImportSolved ready={openImport} />

      {groups.map((g) => (
        <div key={g.category} className="mt-10">
          <h2 className="flex items-baseline justify-between gap-4 text-[22px] leading-[1.3] font-medium">
            <span>{g.category}</span>
            <span className="text-[13px] font-normal whitespace-nowrap text-muted tabular-nums">
              {g.solved} of {g.problems.length}
            </span>
          </h2>
          <ul className="m-0 mt-2 list-none p-0">{g.problems.map((p) => row(p, "list"))}</ul>
        </div>
      ))}
      {undoLine}
    </section>
  );
}

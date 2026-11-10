import { DIFFICULTY_NAME, type PhaseId, type Problem } from "../data/neetcode";

interface Props {
  problem: Problem;
  phase: PhaseId;
  /** Unique per place on the page, so the Today block and the list never share ids. */
  idPrefix: string;
  /** Solved day, "before", or undefined. */
  solved: string | undefined;
  shaky: boolean;
  /** Solved in either Phase: Shaky can be set. */
  canShaky: boolean;
  onSolved: (solved: boolean) => void;
  onShaky: (shaky: boolean) => void;
}

/** One NeetCode problem: Solved checkbox (label = name), Open link, difficulty pill, Shaky toggle (spec 4.5). */
export function ProblemRow({ problem, phase, idPrefix, solved, shaky, canShaky, onSolved, onShaky }: Props) {
  const id = `${idPrefix}-${phase}-${problem.slug}`;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border py-3 first:border-t-0">
      <div className="flex min-w-0 flex-1 basis-[220px] items-center gap-3">
        <input
          id={id}
          type="checkbox"
          checked={!!solved}
          onChange={(e) => onSolved(e.target.checked)}
          className="size-5 shrink-0 cursor-pointer accent-text"
        />
        <label htmlFor={id} className="cursor-pointer">
          {problem.name}
          {solved === "before" && <span className="ml-2 text-[13px] text-muted">solved before</span>}
        </label>
      </div>
      <div className="flex items-center gap-3">
        <span className="rounded-full bg-ground px-2 py-0.5 text-xs text-muted">
          {DIFFICULTY_NAME[problem.difficulty]}
        </span>
        <a
          href={problem.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${problem.name} on neetcode.io`}
          className="rounded-sm text-text underline underline-offset-2"
        >
          Open
        </a>
        <button
          type="button"
          aria-pressed={shaky}
          disabled={!canShaky && !shaky}
          onClick={() => onShaky(!shaky)}
          aria-label={`Shaky: ${problem.name}`}
          className={
            "h-10 cursor-pointer rounded-full border px-5 font-medium disabled:cursor-not-allowed disabled:opacity-50 " +
            (shaky ? "border-text bg-text text-on-ink" : "border-control-border bg-ground text-text")
          }
        >
          Shaky
        </button>
      </div>
    </li>
  );
}

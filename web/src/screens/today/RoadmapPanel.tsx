import type { StateV2 } from "../../logic/state";
import { TOTAL_LESSONS } from "../../logic/pace";
import { lessonsDone, roadmapBar, type CellStatus } from "../../logic/today";

const CELL: Record<CellStatus, string> = { done: "bg-text", next: "bg-accent", todo: "bg-track" };

/** Row 2, 6 columns: Lessons done and the segmented Stage bar. The whole panel links to the Roadmap. */
export function RoadmapPanel({ state, nextId }: { state: StateV2; nextId: string | null }) {
  const done = lessonsDone(state);
  return (
    <a
      href="#/roadmap"
      className="col-span-12 block rounded-panel bg-surface p-6 text-text no-underline min-[820px]:col-span-6"
    >
      <h2 className="m-0 mb-3 text-[13px] leading-[1.55] font-normal text-muted">Roadmap</h2>
      <p className="m-0 tabular-nums">
        <span className="text-[28px] leading-[1.2]">{done}</span>{" "}
        <span className="text-muted">of {TOTAL_LESSONS} Lessons</span>
      </p>
      {/* Two rows of four Stages: eight in a row leave no room for the Stage names under them. */}
      <div aria-hidden="true" className="mt-3 grid grid-cols-4 gap-x-[6px] gap-y-3">
        {roadmapBar(state, nextId).map((s) => (
          <div key={s.n}>
            <div className="flex gap-[2px]">
              {s.cells.map((c) => (
                <span key={c.id} className={`h-2 flex-1 rounded-[4px] ${CELL[c.status]}`} />
              ))}
            </div>
            <div className="mt-1.5 text-[12px] leading-tight text-muted">
              {s.short}
            </div>
          </div>
        ))}
      </div>
    </a>
  );
}

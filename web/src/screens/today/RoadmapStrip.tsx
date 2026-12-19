import { useId } from "react";
import { STEPS } from "../../content/videos";
import type { StepNode, Week } from "../../logic/game";
import { bossLead } from "../../logic/today";
import { CheckIcon, CrownIcon, DiamondIcon } from "../../components/icons";
import { link } from "../../components/ui";

// Done = ink, here (the next Step) = accent, the rest = track (spec 10.1 segmented bar colours).
const cellTone = (n: StepNode) => (n.status === "done" ? "bg-text" : n.here ? "bg-accent" : "bg-track");
const bossTone = (n: StepNode) => (n.status === "done" ? "text-text" : n.here ? "text-accent" : "text-muted");

/** Compact Roadmap on Today: one group per calendar week, bosses as icons, linking to the Roadmap tab. */
export function RoadmapStrip({
  weeks,
  done,
  here,
  boss,
}: {
  weeks: Week[];
  done: number;
  here: StepNode | null;
  boss: { node: StepNode; inSteps: number } | null;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-panel bg-surface p-6 min-[820px]:col-span-7">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="m-0 text-[13px] leading-[1.55] font-normal text-muted tabular-nums">
          System Design · {done} of {STEPS.length} Steps
        </h2>
        <a href="#/roadmap" className={`${link} text-[13px]`}>
          Open the map
        </a>
      </div>
      {/* Rows of three weeks; the counts above and the lines below carry the same facts as text. */}
      <ol aria-hidden="true" className="m-0 grid list-none grid-cols-3 gap-x-3 gap-y-4 p-0">
        {weeks.map((w) => (
          <li key={w.n}>
            <div className="flex h-4 items-center gap-[3px]">
              {w.nodes.map((n) =>
                n.boss ? (
                  <span key={n.id} className={`inline-flex shrink-0 ${bossTone(n)}`}>
                    {n.boss === "final" ? <CrownIcon className="size-4" /> : <DiamondIcon className="size-3" />}
                  </span>
                ) : (
                  <span key={n.id} className={`h-2 min-w-1 flex-1 rounded-[4px] ${cellTone(n)}`} />
                ),
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-[12px] leading-tight text-muted">
              Week {w.n}
              {w.status === "cleared" && <CheckIcon className="size-3 text-text" />}
            </div>
          </li>
        ))}
      </ol>
      {here && (
        <p className="mt-4 mb-0 text-[13px] text-muted tabular-nums">
          You are here: <span className="text-text">Step {here.order}, {here.title}</span>
        </p>
      )}
      {boss && (
        <p className="mt-1 mb-0 text-[13px] text-muted tabular-nums">
          {bossLead(boss.inSteps)}
          <span className="text-text">
            Step {boss.node.order}, {boss.node.title}
          </span>
        </p>
      )}
    </section>
  );
}

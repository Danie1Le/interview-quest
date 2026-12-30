import { useAppState } from "../../StateProvider";
import { nextUnlocks, starterGoals, type Badge, type XpBreakdown } from "../../logic/game";
import { hasNoProgress } from "../../logic/today";
import { BadgeIcon, XpRules } from "../../components/game";
import { PANEL_ID } from "../../logic/office";

/** Earned badges, the next three closest to unlocking (three starter goals before there is progress), and the XP rules. */
export function TrophyShelf({ badges, xp }: { badges: Badge[]; xp: XpBreakdown }) {
  const id = PANEL_ID.trophies; // focus target for the office scene
  const earned = badges.filter((b) => b.earned);
  const starting = hasNoProgress(useAppState().state);
  const next = starting ? starterGoals(badges) : nextUnlocks(badges);
  return (
    <section aria-labelledby={id} className="rounded-panel bg-surface p-6 min-[820px]:col-span-5">
      <h2 id={id} tabIndex={-1} className="m-0 mb-4 text-[13px] leading-[1.55] font-normal text-muted tabular-nums">
        Trophy shelf · {earned.length} of {badges.length}
      </h2>
      {earned.length === 0 ? (
        <p className="m-0 text-muted">No trophies yet.{!starting && " Tick a Step to earn the first."}</p>
      ) : (
        <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
          {earned.map((b) => (
            <li key={b.id} title={b.desc} className="flex w-[76px] flex-col items-center text-center">
              <BadgeIcon b={b} />
              <span className="mt-1.5 text-[12px] leading-tight">{b.name}</span>
              <span className="sr-only">: {b.desc}</span>
            </li>
          ))}
        </ul>
      )}
      {next.length > 0 && (
        <>
          <h3 className="mt-5 mb-2 text-[13px] font-normal text-muted">Next unlocks</h3>
          <ul className="m-0 list-none space-y-2 p-0">
            {next.map((b) => (
              <li key={b.id} className="flex items-center gap-3 text-[13px]">
                <BadgeIcon b={b} size="size-7" />
                <span className="min-w-0 flex-1">
                  {b.name}
                  <span className="text-muted"> · {b.desc}</span>
                </span>
                {b.progress && (
                  <span className="text-muted tabular-nums">
                    {b.progress.done} of {b.progress.total}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-5">
        <XpRules xp={xp} />
      </div>
    </section>
  );
}

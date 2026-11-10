import type { LevelInfo } from "../../logic/game";
import { Flame, LevelBar } from "../../components/game";

/** Heads-up bar: level badge and title, XP bar with XP to next level, streak flame. */
export function Hud({ xp, lvl, streak }: { xp: number; lvl: LevelInfo; streak: number }) {
  return (
    <section
      aria-label="Level and streak"
      className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-panel bg-surface px-6 py-4"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-full bg-xp/15 font-serif text-[26px] text-xp tabular-nums"
        >
          {lvl.level}
        </span>
        <div>
          <div className="text-[13px] text-muted tabular-nums">Level {lvl.level}</div>
          <div className="font-semibold">{lvl.title}</div>
        </div>
      </div>
      <div className="min-w-[180px] flex-1">
        <div className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-[13px] tabular-nums">
          <span className="font-semibold text-xp">{xp.toLocaleString("en")} XP</span>
          <span className="text-muted">
            {lvl.toNext} XP to Level {lvl.level + 1}
          </span>
        </div>
        <LevelBar lvl={lvl} />
      </div>
      <div className="flex items-center gap-2">
        <Flame n={streak} className="size-8" />
        <div>
          <div className="text-[22px] leading-none font-semibold tabular-nums">{streak}</div>
          <div className="text-[12px] text-muted">day streak</div>
        </div>
      </div>
    </section>
  );
}

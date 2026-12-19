// Game layer widgets (#57): XP chip, level bar, streak flame, badge icon, quest status dot. Gold (--xp) is
// only for XP, levels, the streak flame and earned badges.
import { XP_RULES, type Badge, type LevelInfo, type QuestStatus, type XpBreakdown } from "../logic/game";
import { CheckIcon, CrownIcon, DiamondIcon, FlameIcon, LockIcon, StarIcon } from "./icons";

/** "+140 XP" while open, "+130 XP earned" once done. */
export function XpChip({ xp, earned = false }: { xp: number; earned?: boolean }) {
  return (
    <span className="inline-flex items-center rounded-full bg-xp/15 px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap text-xp tabular-nums">
      +{xp} XP{earned ? " earned" : ""}
    </span>
  );
}

/** Progress through the current level, as a progressbar. */
export function LevelBar({ lvl }: { lvl: LevelInfo }) {
  return (
    <div
      role="progressbar"
      aria-label={`Level ${lvl.level} progress`}
      aria-valuemin={0}
      aria-valuemax={lvl.span}
      aria-valuenow={lvl.into}
      aria-valuetext={`${lvl.into} of ${lvl.span} XP, ${lvl.toNext} to level ${lvl.level + 1}`}
      className="h-2.5 overflow-hidden rounded-full bg-track"
    >
      <div className="iq-fill h-full rounded-full bg-xp" style={{ width: `${Math.max(3, lvl.pct * 100)}%` }} />
    </div>
  );
}

/** Streak flame: gold while the streak is alive, muted at 0. */
export function Flame({ n, className = "size-7" }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex ${n > 0 ? "text-xp" : "text-muted"}`}>
      <FlameIcon className={className} />
    </span>
  );
}

/** Round badge icon: gold when earned, a lock when not. Decorative; the name is given as text next to it. */
export function BadgeIcon({ b, size = "size-12" }: { b: Badge; size?: string }) {
  const Icon = b.group === "streak" ? FlameIcon : b.id === "final-boss" ? CrownIcon : b.group === "roadmap" ? DiamondIcon : StarIcon;
  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${size} shrink-0 items-center justify-center rounded-full ${
        b.earned ? "bg-xp/15 text-xp ring-1 ring-xp" : "bg-ground text-muted ring-1 ring-control-border"
      }`}
    >
      {b.earned ? <Icon className="size-1/2" /> : <LockIcon className="size-[40%]" />}
    </span>
  );
}

/** Quest status dot: ink check when cleared, dashed when skipped, an empty ring while open. */
export function QuestDot({ status }: { status: QuestStatus }) {
  const cleared = status === "done" || status === "free";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 ${
        cleared
          ? "border-transparent bg-text text-on-ink"
          : status === "skipped"
            ? "border-dashed border-control-border"
            : "border-control-border"
      }`}
    >
      {cleared && <CheckIcon className="size-4" />}
    </span>
  );
}

/** The XP rules, small, in a disclosure, with this learner's totals. */
export function XpRules({ xp }: { xp: XpBreakdown }) {
  const r = XP_RULES;
  return (
    <details className="text-[13px] text-muted">
      <summary className="cursor-pointer rounded-sm">How XP works</summary>
      <ul className="mt-2 mb-0 list-disc space-y-0.5 pl-5">
        <li>
          Lesson {r.lesson} · design Lesson (mini-boss) {r.miniBoss} · mock interview (final boss) {r.finalBoss}
        </li>
        <li>Video plan Step ticked: {r.lesson}</li>
        <li>Recall check Got it: {r.recallGot} each</li>
        <li>
          Warm-up answer {r.warmupAnswer} (once per question) · retired question +{r.recallRetired}
        </li>
        <li>
          NeetCode Easy {r.solve.E} · Medium {r.solve.M} · Hard {r.solve.H}, once per problem. Problems solved before the app
          count too.
        </li>
        <li>Shaky review {r.review}</li>
        <li>Each level needs 100 XP more than the last (100, 200, 300 …)</li>
      </ul>
      <p className="mt-2 mb-0 tabular-nums">
        Yours: Lessons {xp.lessons} · Steps {xp.videos} · Warm-up {xp.warmup} · NeetCode {xp.neetcode} · Reviews {xp.reviews} ={" "}
        {xp.total.toLocaleString("en")} XP
      </p>
    </details>
  );
}

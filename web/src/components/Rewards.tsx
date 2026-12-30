// Rewards (#57): a +XP pop, a level-up toast and a Day-cleared toast, fired when XP, the level or the
// day-cleared state goes up during this session. Lives at app level, so finishing a Lesson on the Lesson
// page still shows them on the way back to Today. Never fires on first load, when the date rolls over,
// or when another tab or a sync replaces the state (an import, a reset or work done elsewhere is not a reward here).
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppState } from "../StateProvider";
import { lessons } from "../content/lessons";
import { useToday } from "../hooks/useToday";
import { dayCleared, levelOf, quests, rewardsBetween, xpBreakdown, xpToday, type RewardMark } from "../logic/game";
import { CrownIcon, StarIcon } from "./icons";
import { primary } from "./ui";

type Toast = { id: number; kind: "level"; level: number; title: string } | { id: number; kind: "day" };

const POP_MS = 1700;
const TOAST_MS = 6000;
let seq = 0;

/** `quiet` (Backup screen): an import or reset replaces the state; that is not a reward. */
export function Rewards({ quiet }: { quiet: boolean }) {
  const { state, external, synced } = useAppState();
  const today = useToday();
  const xp = xpBreakdown(state, lessons).total;
  const lvl = levelOf(xp);
  const qs = quests(state, lessons, today);
  const cleared = dayCleared(qs);
  const dayXp = xpToday(state, lessons, today);

  const [pop, setPop] = useState<{ id: number; xp: number } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const mark: RewardMark = { today, external, synced, xp, level: lvl.level, cleared };
  const prev = useRef(mark);

  // Runs when any field of `mark` changes (the object itself is rebuilt every render).
  useEffect(() => {
    const r = rewardsBetween(prev.current, mark, quiet);
    prev.current = mark;
    if (r.xpGain > 0) setPop({ id: ++seq, xp: r.xpGain });
    const add: Toast[] = [];
    if (r.levelUp) add.push({ id: ++seq, kind: "level", level: lvl.level, title: lvl.title });
    if (r.dayCleared) add.push({ id: ++seq, kind: "day" });
    if (add.length > 0) setToasts((t) => [...t, ...add]);
  }, [today, external, synced, xp, lvl.level, lvl.title, cleared, quiet]);

  // The pop leaves by itself.
  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setPop(null), POP_MS);
    return () => clearTimeout(t);
  }, [pop]);

  const toast = toasts[0] ?? null;
  const dismiss = useCallback(() => setToasts((t) => t.slice(1)), []);

  // One toast at a time: Escape or Nice dismisses it, or it leaves after a few seconds.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(dismiss, TOAST_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [toast, dismiss]);

  return (
    <>
      {pop && (
        <div aria-hidden="true" className="pointer-events-none fixed top-20 right-4 z-40 min-[480px]:right-6">
          <span key={pop.id} className="iq-pop inline-block rounded-full bg-xp px-4 py-2 text-[18px] font-semibold text-on-ink tabular-nums">
            +{pop.xp} XP
          </span>
        </div>
      )}
      <p role="status" className="sr-only">
        {pop ? `Plus ${pop.xp} XP.` : ""}
      </p>

      {/* Always mounted, so screen readers hear the toast when it appears (politely). */}
      <div role="status" className="pointer-events-none fixed inset-x-0 top-6 z-50 flex justify-center px-4">
        {toast && (
          <div
            key={toast.id}
            className="iq-rise pointer-events-auto w-full max-w-[420px] rounded-panel border border-xp bg-surface p-6 text-center"
          >
            <span aria-hidden="true" className="mx-auto flex size-14 items-center justify-center rounded-full bg-xp text-on-ink">
              {toast.kind === "day" ? <StarIcon className="size-7" /> : <CrownIcon className="size-7" />}
            </span>
            <p className="mt-3 mb-1 font-serif text-[30px] leading-tight tabular-nums">
              {toast.kind === "day" ? "Day cleared" : `Level ${toast.level}`}
            </p>
            <p className="m-0 text-muted tabular-nums">
              {toast.kind === "day"
                ? `${qs.length === 2 ? "Both" : "All three"} quests done · +${dayXp} XP today.`
                : `Level up! You are now ${toast.title}.`}
            </p>
            <button
              type="button"
              onClick={dismiss}
              className={`${primary} mt-4`}
            >
              Nice
            </button>
          </div>
        )}
      </div>
    </>
  );
}

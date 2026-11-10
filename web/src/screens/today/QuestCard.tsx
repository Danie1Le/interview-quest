import type { ComponentType, ReactNode, Ref } from "react";
import type { Quest } from "../../logic/game";
import { QuestDot, XpChip } from "../../components/game";
import { PANEL_ID } from "../../logic/office";

/** One of the three quest cards on Today: label row with status dot, h2, body, then XP chip, status and actions. */
export function QuestCard({
  quest,
  Icon,
  label,
  heading,
  headingRef,
  status,
  actions,
  children,
}: {
  quest: Pick<Quest, "id" | "status" | "xp">;
  Icon: ComponentType<{ className?: string }>;
  label: ReactNode;
  heading: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  /** Short state in words: "Cleared", "2 of 4 solved today", "Skipped today". */
  status: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const cleared = quest.status === "done" || quest.status === "free";
  return (
    <li className="flex min-w-0 flex-col rounded-panel bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 inline-flex items-start gap-2 text-[13px] text-muted tabular-nums">
          <Icon className="mt-[3px] size-4 shrink-0" />
          <span>{label}</span>
        </p>
        <QuestDot status={quest.status} />
      </div>
      <h2
        ref={headingRef}
        id={PANEL_ID[quest.id]}
        tabIndex={-1}
        className="mt-2 mb-1 font-serif text-[24px] leading-[1.2] font-normal"
      >
        {heading}
      </h2>
      {children}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <span className="flex flex-wrap items-center gap-2">
          {quest.xp > 0 && <XpChip xp={quest.xp} earned={cleared} />}
          <span className="text-[12px] text-muted tabular-nums">{status}</span>
        </span>
        {actions && <span className="flex flex-wrap items-center gap-1">{actions}</span>}
      </div>
    </li>
  );
}

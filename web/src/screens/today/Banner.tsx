import type { ReactNode } from "react";

/** A notice above the quest board: backup reminder, storage or load warning (spec 4.1, 10.4). */
export function Banner({ label, children, actions }: { label: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-card border border-control-border px-5 py-3"
    >
      <p className="m-0">{children}</p>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

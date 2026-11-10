import { useId, useState, type ReactNode } from "react";
import type { Html } from "../../content/types";
import { InlineHtml } from "./Html";
import { accentTextBtn, onSurface } from "./ui";

/** Trade-offs (spec 4.2): Use when / Avoid when side by side, stacked on phones. */
export function TradeoffPanels({ useWhen, avoidWhen }: { useWhen: readonly Html[]; avoidWhen: readonly Html[] }) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <Panel title="Use when" items={useWhen} />
      <Panel title="Avoid when" items={avoidWhen} />
    </div>
  );
}

function Panel({ title, items }: { title: string; items: readonly Html[] }) {
  return (
    <div className={`rounded-card bg-surface px-5 py-4 ${onSurface}`}>
      <h3 className="m-0 mb-2 text-[13px] font-normal text-muted">{title}</h3>
      <ul className="m-0 list-disc pl-5">
        {items.map((html, i) => (
          <li key={i} className="my-1.5">
            <InlineHtml html={html} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The interview callout: 3 px teal left rule (spec 10.1 item 4). */
export function Callout({ children }: { children: ReactNode }) {
  return <div className="border-l-[3px] border-accent py-1 pl-4">{children}</div>;
}

/**
 * Show / hide toggle (spec 4: aria-expanded, no focus move). The revealed content is
 * inserted right after the button so screen readers read it next.
 */
export function Reveal({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" aria-expanded={open} aria-controls={id} className={`${accentTextBtn} mt-2`} onClick={() => setOpen(!open)}>
        {open ? label.replace(/^Show/, "Hide") : label}
      </button>
      <div id={id} hidden={!open}>
        {open && children}
      </div>
    </>
  );
}

/** Say it in an interview (spec 4.2 item 6): prompt, then the model answer points behind a reveal. */
export function SayIt({ prompt, points }: { prompt: Html; points: readonly Html[] }) {
  return (
    <>
      <Callout>
        <p className="m-0">
          <InlineHtml html={prompt} />
        </p>
      </Callout>
      <Reveal label="Show model answer">
        <PointList points={points} />
      </Reveal>
    </>
  );
}

export function PointList({ points }: { points: readonly Html[] }) {
  return (
    <ul className="mt-2 mb-0 list-disc pl-6">
      {points.map((html, i) => (
        <li key={i} className="my-1.5">
          <InlineHtml html={html} />
        </li>
      ))}
    </ul>
  );
}

/** Mock checklist (spec 4.2 item 7): checkboxes held in memory only, never saved. */
export function Checklist({ points }: { points: readonly Html[] }) {
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  const base = useId();
  return (
    <ul className="m-0 list-none p-0">
      {points.map((html, i) => (
        <li key={i} className="flex items-start gap-3 py-2">
          <input
            id={`${base}-${i}`}
            type="checkbox"
            checked={checked.has(i)}
            onChange={() =>
              setChecked((prev) => {
                const next = new Set(prev);
                if (next.has(i)) next.delete(i);
                else next.add(i);
                return next;
              })
            }
            className="mt-[3px] size-[18px] shrink-0 cursor-pointer accent-text"
          />
          <label htmlFor={`${base}-${i}`} className="cursor-pointer">
            <InlineHtml html={html} />
          </label>
        </li>
      ))}
    </ul>
  );
}

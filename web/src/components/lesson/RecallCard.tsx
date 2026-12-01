import { useEffect, useRef, useState } from "react";
import type { RecallQuestion } from "../../content/types";
import type { Mark } from "../../logic/state";
import { InlineHtml } from "./Html";
import { accentTextBtn, mutedTextBtn, onSurface } from "./ui";
import { primary, secondary } from "../ui";

/**
 * One Recall check question (spec 4.2 item 5). Show answer reveals the answer and
 * Missed it / Got it; after marking, the card shows the mark and a Change button that
 * clears it. The answer is inserted after its button so screen readers read it next.
 */
export function RecallCard({
  n,
  question,
  mark,
  onMark,
}: {
  n: number;
  question: RecallQuestion;
  mark: Mark | undefined;
  onMark: (mark: Mark | null) => void;
}) {
  const [open, setOpen] = useState(mark !== undefined);
  // Marking or Change removes the focused button; keep keyboard users on the card.
  const focusNext = useRef<"change" | "missed" | null>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  const missedRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const target = focusNext.current === "change" ? changeRef : focusNext.current === "missed" ? missedRef : null;
    focusNext.current = null;
    target?.current?.focus();
  }, [mark]);

  return (
    <li className={`rounded-card bg-surface px-5 py-4 ${onSurface}`}>
      <p className="m-0">
        <span className="font-semibold tabular-nums">{n}.</span> <InlineHtml html={question.q} />
      </p>
      <button type="button" aria-expanded={open} className={`${accentTextBtn} mt-1`} onClick={() => setOpen(!open)}>
        {open ? "Hide answer" : "Show answer"}
      </button>
      {open && (
        <p className="mt-1 mb-0">
          <InlineHtml html={question.a} />
        </p>
      )}
      {mark !== undefined ? (
        <p className="mt-3 mb-0 flex flex-wrap items-center gap-x-4">
          <span className="font-medium">{mark === "got" ? "Got it" : "Missed it"}</span>
          <button
            type="button"
            ref={changeRef}
            className={mutedTextBtn}
            onClick={() => {
              focusNext.current = "missed";
              setOpen(true);
              onMark(null);
            }}
          >
            Change<span className="sr-only"> mark for question {n}</span>
          </button>
        </p>
      ) : (
        open && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              ref={missedRef}
              className={secondary}
              onClick={() => {
                focusNext.current = "change";
                onMark("missed");
              }}
            >
              Missed it
            </button>
            <button
              type="button"
              className={primary}
              onClick={() => {
                focusNext.current = "change";
                onMark("got");
              }}
            >
              Got it
            </button>
          </div>
        )
      )}
    </li>
  );
}

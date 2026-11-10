// Warm-up screen (spec 4.3): one question at a time, marking per rule 6.2.
import { useEffect, useRef, useState } from "react";
import { useAppState, useStore } from "../StateProvider";
import { lessons } from "../content/lessons";
import { dayOf } from "../logic/dates";
import { nextLesson, resumeSection } from "../logic/lesson";
import { answerWarmup, warmupSession } from "../logic/warmup";
import type { Mark } from "../logic/state";

const btn = "inline-flex h-10 cursor-pointer items-center rounded-full px-5 font-medium no-underline";
const primary = `${btn} border-0 bg-text text-on-ink`;
const secondary = `${btn} border border-control-border bg-ground text-text`;
const textBtn = "h-10 cursor-pointer rounded-full border-0 bg-transparent px-0 font-medium text-accent";

function BackLink() {
  return (
    <p className="mb-6">
      <a href="#/" className="rounded-sm text-muted">
        ← Today
      </a>
    </p>
  );
}

export function Warmup() {
  const store = useStore();
  const { state } = useAppState();
  // The list is fixed on arrival: answering shrinks `warmupList`, but the session keeps its order.
  const [session] = useState(() => {
    const today = dayOf(new Date());
    return { ...warmupSession(store.getSnapshot().state, lessons, today), today };
  });
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const prevIndex = useRef(index);

  // After an answer, move focus to the next card (or the done heading) so it is not lost with the removed button.
  // Comparing with the previous index keeps mount and StrictMode re-runs from stealing focus.
  useEffect(() => {
    if (prevIndex.current !== index) (cardRef.current ?? headingRef.current)?.focus();
    prevIndex.current = index;
  }, [index]);

  const { items, answered, total } = session;
  const item = items[index];

  if (total === 0) {
    return (
      <section aria-labelledby="warmup-h1" className="mx-auto max-w-[680px]">
        <BackLink />
        <h1 id="warmup-h1" className="m-0 text-[28px] leading-[1.2] font-semibold">
          Nothing due today.
        </h1>
      </section>
    );
  }

  if (!item) {
    const next = nextLesson(state, lessons);
    const resume = next ? resumeSection(state, next.id) !== null : false;
    return (
      <section aria-labelledby="warmup-h1" className="mx-auto max-w-[680px]">
        <BackLink />
        <h1 id="warmup-h1" ref={headingRef} tabIndex={-1} className="m-0 outline-none text-[28px] leading-[1.2] font-semibold">
          Warm-up done.
        </h1>
        <div className="mt-6 flex flex-wrap gap-3">
          {next && (
            <a href={`#/lesson/${encodeURIComponent(next.id)}`} className={primary}>
              <span className="tabular-nums">
                {resume ? "Resume" : "Start lesson"} · {next.minutes} min
              </span>
            </a>
          )}
          <a href="#/" className={secondary}>
            ← Today
          </a>
        </div>
      </section>
    );
  }

  const mark = (result: Mark) => {
    store.update((s) => answerWarmup(s, item.key, result, session.today));
    setRevealed(false);
    setIndex(index + 1);
  };

  return (
    <section aria-labelledby="warmup-h1" className="mx-auto max-w-[680px]">
      <BackLink />
      <h1 id="warmup-h1" ref={headingRef} tabIndex={-1} className="m-0 outline-none text-[13px] font-normal text-muted">
        <span className="tabular-nums">
          Warm-up · {answered + index + 1} of {total}
        </span>
      </h1>
      <div
        key={item.key}
        ref={cardRef}
        tabIndex={-1}
        aria-labelledby="warmup-q"
        className="mt-4 rounded-card bg-surface px-5 py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <p id="warmup-q" className="m-0 text-[18px] leading-[1.45] font-medium" dangerouslySetInnerHTML={{ __html: item.question.q }} />
        <p className="mt-2 mb-0 text-[13px] text-muted">from {item.lesson.title}</p>
        <div className="mt-4">
          <button
            type="button"
            className={textBtn}
            aria-expanded={revealed}
            aria-controls="warmup-a"
            onClick={() => setRevealed((r) => !r)}
          >
            Show answer
          </button>
          {revealed && (
            <>
              <p id="warmup-a" className="mt-2 mb-0" dangerouslySetInnerHTML={{ __html: item.question.a }} />
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" className={secondary} onClick={() => mark("missed")}>
                  Missed it
                </button>
                <button type="button" className={primary} onClick={() => mark("got")}>
                  Got it
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

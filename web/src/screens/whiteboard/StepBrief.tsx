import { useRef } from "react";
import { useAppState, useStore } from "../../StateProvider";
import { lessonById } from "../../content/lessons";
import type { Step } from "../../content/videos";
import { InlineHtml } from "../../components/lesson/Html";
import { PointList, Reveal } from "../../components/lesson/Sections";
import { onSurface } from "../../components/lesson/ui";
import { primary } from "../../components/ui";
import { useToday } from "../../hooks/useToday";
import { dayOf } from "../../logic/dates";
import { formatDate } from "../../logic/today";
import { tick } from "../../logic/videoPlan";

/** What a design works through, in order: the headings of the Delivery Framework (the plan's second Step). */
const FRAMEWORK = ["Requirements", "Core entities", "API", "High-level design", "Deep dives"];

/**
 * Above a Step's Board (spec 4.7): the interview prompt of its related design Lesson with the Lesson's points behind
 * Show checklist, or the Delivery Framework headings when it has none, and Mark done.
 */
export function StepBrief({ step }: { step: Step }) {
  const store = useStore();
  const { state } = useAppState();
  const today = useToday();
  const doneRef = useRef<HTMLParagraphElement>(null);
  const lesson = step.lessons.map((id) => lessonById(id)).find((l) => l?.kind === "design");
  const doneOn = state.videos[step.id];

  const markDone = () => {
    store.update((s) => tick(s, step.id, dayOf(new Date())));
    doneRef.current?.focus(); // the button is gone
  };

  return (
    <section
      aria-label="What to design"
      className={`mb-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 rounded-card bg-surface px-4 py-3 ${onSurface}`}
    >
      <div className="min-w-0 flex-1 basis-[260px]">
        {lesson ? (
          <>
            <p className="m-0 text-[13px] text-muted">Interview prompt · {lesson.title}</p>
            <p className="m-0">
              <InlineHtml html={lesson.interview.prompt} />
            </p>
            {/* A mouse click gives the focus back, so holding Space pans the Board instead of pressing this again. Taps, keys
                and screen readers keep it, and so do browsers whose click has no `pointerType` (Safari before 18.2, Firefox before 129). */}
            <div
              onClick={(e) => {
                if ((e.nativeEvent as PointerEvent).pointerType === "mouse") (e.target as HTMLElement).closest("button")?.blur();
              }}
            >
              <Reveal label="Show checklist">
                <PointList points={lesson.interview.points} />
              </Reveal>
            </div>
          </>
        ) : (
          <>
            <p className="m-0 text-[13px] text-muted">Delivery Framework</p>
            <ol className="m-0 flex list-inside list-decimal flex-wrap gap-x-5 gap-y-1 p-0">
              {FRAMEWORK.map((heading) => (
                <li key={heading}>{heading}</li>
              ))}
            </ol>
          </>
        )}
      </div>
      <div>
        {doneOn === undefined && (
          <button type="button" className={primary} onClick={markDone}>
            Mark done
          </button>
        )}
        {/* Always mounted, so screen readers hear it when it appears. */}
        <p ref={doneRef} role="status" tabIndex={-1} className="m-0 font-medium outline-none">
          {doneOn !== undefined && (doneOn === today ? "Step done today." : `Step done on ${formatDate(doneOn)}.`)}
        </p>
      </div>
    </section>
  );
}

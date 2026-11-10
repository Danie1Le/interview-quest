import { useEffect, useId, useRef, useState } from "react";
import type { Lesson } from "../../content/lessons";
import { warmupMinutes } from "../../logic/warmup";
import { formatDay, plural, type WarmupView } from "../../logic/today";
import { label, panel, row, secondary, textBtn } from "./ui";

/** Row 1, 4 columns: today's Warm-up (spec 4.1). */
export function WarmupPanel({
  view,
  onSkip,
  onUnskip,
}: {
  view: WarmupView<Lesson>;
  onSkip: () => void;
  onUnskip: () => void;
}) {
  const id = useId();
  const doNowRef = useRef<HTMLAnchorElement>(null);
  const [skippedHere, setSkippedHere] = useState(false);
  // Skip today removes its own button: keep focus on the panel's next control.
  useEffect(() => {
    if (skippedHere && view.kind === "skipped") {
      doNowRef.current?.focus();
      setSkippedHere(false);
    }
  }, [skippedHere, view.kind]);

  const cls = `${panel} col-span-12 min-[820px]:col-span-4`;

  if (view.kind === "skipped") {
    return (
      <section aria-labelledby={id} className={`${cls} self-start`}>
        <h2 id={id} className="sr-only">
          Warm-up
        </h2>
        <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="tabular-nums">Warm-up skipped. {plural(view.count, "question")} still due.</span>
          <a ref={doNowRef} href="#/warmup" className={secondary} onClick={onUnskip}>
            Do it now
          </a>
        </p>
      </section>
    );
  }

  if (view.kind !== "due") {
    const text =
      view.kind === "never"
        ? "Nothing to warm up yet. Questions you miss in a Recall check come back here."
        : view.kind === "empty"
          ? "Nothing due today."
          : view.next
            ? `Warm-up done. Next due ${formatDay(view.next)}.`
            : "Warm-up done.";
    return (
      <section aria-labelledby={id} className={cls}>
        <h2 id={id} className={label}>
          Warm-up
        </h2>
        <p className="m-0">{text}</p>
      </section>
    );
  }

  const n = view.items.length;
  return (
    <section aria-labelledby={id} className={cls}>
      <h2 id={id} className={`${label} tabular-nums`}>
        Warm-up · {plural(n, "question")} · {warmupMinutes(n)} min
      </h2>
      <ul className="m-0 list-none p-0">
        {view.items.map((item) => (
          <li key={item.key} className={row}>
            <div dangerouslySetInnerHTML={{ __html: item.question.q }} />
            <div className="text-[12px] text-muted">from {item.lesson.title}</div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a href="#/warmup" className={secondary}>
          Do warm-up
        </a>
        <button
          type="button"
          className={textBtn}
          onClick={() => {
            onSkip();
            setSkippedHere(true);
          }}
        >
          Skip today
        </button>
      </div>
    </section>
  );
}

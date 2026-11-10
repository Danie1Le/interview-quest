// Today screen (spec 4.1): open on the next action.
import { useEffect, useRef, useState } from "react";
import { useAppState, useStore } from "../StateProvider";
import { lessons } from "../content/lessons";
import { needsBackupReminder } from "../logic/reminder";
import { REMINDER_DISMISSED_KEY, WARMUP_SKIPPED_KEY } from "../logic/state";
import { formatDay, greeting, isFirstRun, nextView, subline, warmupView } from "../logic/today";
import { useToday } from "../hooks/useToday";
import { takeFlash } from "../flash";
import { downloadText } from "../download";
import { Banner } from "./today/Banner";
import { NextLessonPanel } from "./today/NextLessonPanel";
import { WarmupPanel } from "./today/WarmupPanel";
import { NeetCodePanel } from "./today/NeetCodePanel";
import { RoadmapPanel } from "./today/RoadmapPanel";
import { useDayFlag } from "./today/useDayFlag";
import { link, primary, textBtn } from "./today/ui";

// The load warning (unreadable data) is shown until dismissed once per page load.
let warningDismissed = false;

export function Today() {
  const store = useStore();
  const { state, storageOk, warning } = useAppState();
  const today = useToday();
  const [status, setStatus] = useState("");
  const [, setWarningTick] = useState(0);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [reminderDismissed, setReminderDismissed] = useDayFlag(store.storage, REMINDER_DISMISSED_KEY, today);
  const [warmupSkipped, setWarmupSkipped] = useDayFlag(store.storage, WARMUP_SKIPPED_KEY, today);

  // "Lesson N done." and similar, left by the screen we came from.
  useEffect(() => {
    const m = takeFlash();
    if (m) setStatus(m);
  }, []);

  const view = nextView(state, lessons);
  const showReminder = needsBackupReminder(state, today) && !reminderDismissed;

  // A banner button removes its banner: move focus to the greeting.
  const focusH1 = () => setTimeout(() => h1Ref.current?.focus(), 0);

  const doExport = () => {
    const file = store.exportNow(today);
    downloadText(file.filename, file.text);
    setStatus(`Exported ${file.filename}.`);
    focusH1();
  };

  return (
    <section aria-labelledby="today-h1">
      {!storageOk && (
        <Banner label="Storage">
          Storage is unavailable, so progress will not be saved. Export from{" "}
          <a href="#/backup" className={link}>
            Backup
          </a>{" "}
          before closing.
        </Banner>
      )}
      {warning && !warningDismissed && (
        <Banner
          label="Saved data"
          actions={
            <button
              type="button"
              className={textBtn}
              onClick={() => {
                warningDismissed = true;
                setWarningTick((n) => n + 1);
                focusH1();
              }}
            >
              Dismiss
            </button>
          }
        >
          {warning}
        </Banner>
      )}
      {showReminder && (
        <Banner
          label="Backup reminder"
          actions={
            <>
              <button type="button" className={primary} onClick={doExport}>
                Export
              </button>
              <button
                type="button"
                className={textBtn}
                onClick={() => {
                  setReminderDismissed(true);
                  focusH1();
                }}
              >
                Not today
              </button>
            </>
          }
        >
          <span className="tabular-nums">
            {state.lastExport ? `Last backup was ${formatDay(state.lastExport)}.` : "No backup yet."}
          </span>
        </Banner>
      )}

      <h1
        id="today-h1"
        ref={h1Ref}
        tabIndex={-1}
        className="m-0 mb-2 font-serif text-[34px] leading-[1.15] font-normal tracking-[-0.01em] tabular-nums min-[820px]:text-[44px]"
      >
        {greeting(view, today)}
      </h1>
      <p className="m-0 text-muted tabular-nums">{subline(state, today)}</p>
      {storageOk && isFirstRun(state) && (
        <p className="mt-2 mb-0 text-[13px] text-muted">
          Progress is saved in this browser only. Export it from{" "}
          <a href="#/backup" className="rounded-sm text-muted underline underline-offset-2">
            Backup
          </a>
          .
        </p>
      )}
      <p role="status" className="m-0 text-[13px]">
        {status && <span className="mt-2 block">{status}</span>}
      </p>

      <div className="mt-8 grid grid-cols-12 gap-4">
        <NextLessonPanel view={view} />
        <WarmupPanel
          view={warmupView(state, lessons, today, warmupSkipped)}
          onSkip={() => setWarmupSkipped(true)}
          onUnskip={() => setWarmupSkipped(false)}
        />
        <NeetCodePanel today={today} onStatus={setStatus} />
        <RoadmapPanel state={state} nextId={view.kind === "next" ? view.lesson.id : null} />
      </div>
    </section>
  );
}

// Today screen (spec 4.1, #57 quest board): open on the next action, as three daily quests.
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useAppState, useStore } from "../StateProvider";
import { lessons } from "../content/lessons";
import { dayOf } from "../logic/dates";
import { CAN_BE_CLEARED } from "../logic/keepData";
import { needsBackupReminder } from "../logic/reminder";
import { OFFICE_HIDDEN_KEY, REMINDER_DISMISSED_KEY, WARMUP_SKIPPED_KEY } from "../logic/state";
import { readKey, removeKey, writeKey } from "../logic/storage";
import { formatDay, isFirstRun, nextLine, subline, warmupView } from "../logic/today";
import { boardHref, tickedSteps } from "../logic/videoPlan";
import { streak } from "../logic/streak";
import {
  badges,
  dayCleared,
  levelOf,
  nextBoss,
  questCleared,
  quests,
  stepWeeks,
  xpBreakdown,
  xpToday,
  questById,
} from "../logic/game";
import { PANEL_ID, arriveAction, clickIntent, officeQuests, type Intent } from "../logic/office";
import { useToday } from "../hooks/useToday";
import { OfficeScene, type OfficeControl, type StationId } from "../office/OfficeScene";
import { useSync } from "../syncSession";
import { takeFlash } from "../flash";
import { downloadText } from "../download";
import { Banner } from "./today/Banner";
import { Hud } from "./today/Hud";
import { StepQuest } from "./today/StepQuest";
import { WarmupQuest } from "./today/WarmupQuest";
import { NeetCodeQuest } from "./today/NeetCodeQuest";
import { TrophyShelf } from "./today/TrophyShelf";
import { RoadmapStrip } from "./today/RoadmapStrip";
import { useDayFlag } from "./today/useDayFlag";
import { useUndo } from "../components/Undo";
import { link, primary, textBtn } from "../components/ui";

// The load warning (unreadable data) is shown until dismissed once per page load.
let warningDismissed = false;

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Bring a Today panel into view and focus its heading. */
function focusPanel(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView?.({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
}

export function Today() {
  const store = useStore();
  const { state, storageOk, warning } = useAppState();
  const today = useToday();
  const sync = useSync()?.view; // undefined where Sync is not available
  const signedIn = sync !== undefined && (sync.restoring || sync.status !== null);
  const [status, setStatus] = useState("");
  const { withUndo, undoLine } = useUndo();
  const [, setWarningTick] = useState(0);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [reminderDismissed, setReminderDismissed] = useDayFlag(store.storage, REMINDER_DISMISSED_KEY, today);
  const [warmupSkipped, setWarmupSkipped] = useDayFlag(store.storage, WARMUP_SKIPPED_KEY, today);

  // "Lesson N done." and similar, left by the screen we came from.
  useEffect(() => {
    const m = takeFlash();
    if (m) setStatus(m);
  }, []);

  const qs = quests(state, lessons, today, warmupSkipped);
  const neetcodeQ = questById(qs, "neetcode");
  const stepQ = questById(qs, "step");
  const cleared = dayCleared(qs);
  const upNext = nextLine(state, today, cleared);
  const xp = xpBreakdown(state, lessons);
  const weeks = stepWeeks(state, today);
  const here = weeks.flatMap((w) => w.nodes).find((n) => n.here) ?? null;
  const showReminder = needsBackupReminder(state, today) && !reminderDismissed && !(signedIn && !sync.failing);
  const warmup = warmupView(state, lessons, today, warmupSkipped);
  const lvl = levelOf(xp.total);
  const allBadges = badges(state);
  const office = officeQuests(qs);

  // Office scene (#58): a quest card link walks the character to its station first,
  // then follows the link on arrival. `intent` is that link, until a walk ends.
  const officeRef = useRef<OfficeControl>(null);
  const intent = useRef<Intent | null>(null);
  const walkThen = (s: StationId) => (e: MouseEvent<HTMLAnchorElement>) => {
    const i = clickIntent(s, e.currentTarget.getAttribute("href"), e);
    if (!i) return;
    intent.current = i;
    // No visible walk (no WebGL, off-screen, reduced motion, already there): the link works as usual.
    if (officeRef.current?.walkTo(s)) e.preventDefault();
    else intent.current = null;
  };
  const onArrive = (s: StationId) => {
    const a = arriveAction(s, {
      intent: intent.current,
      board: here && boardHref(here),
      warmupDue: warmup.kind === "due",
    });
    intent.current = null;
    if ("go" in a) window.location.hash = a.go;
    else focusPanel(a.focus);
  };

  // Hidden, the office is not mounted, so its 3D code never loads and the cards' links work as plain links.
  const [officeHidden, setOfficeHidden] = useState(() => readKey(store.storage, OFFICE_HIDDEN_KEY) !== null);
  const toggleOffice = () => {
    if (officeHidden) removeKey(store.storage, OFFICE_HIDDEN_KEY);
    else writeKey(store.storage, OFFICE_HIDDEN_KEY, "1");
    // Hiding ends the walk: a link still being walked to is followed now, as when the scene fails.
    const clicked = intent.current;
    if (clicked && officeRef.current?.walkingTo() === clicked.s) window.location.hash = clicked.to;
    intent.current = null;
    setOfficeHidden(!officeHidden);
  };

  // A banner button removes its banner: move focus to the h1.
  const focusH1 = () => setTimeout(() => h1Ref.current?.focus(), 0);

  const doExport = () => {
    const file = store.exportNow(dayOf(new Date()));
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

      <div className="mb-4">
        {/* One button for both, above the office: it keeps its place and the focus. */}
        <div className="flex justify-end">
          <button type="button" className={textBtn} onClick={toggleOffice}>
            {officeHidden ? "Show the 3D office" : "Hide the 3D office"}
          </button>
        </div>
        {!officeHidden && (
          <OfficeScene
            ref={officeRef}
            level={lvl.level}
            badges={allBadges.filter((b) => b.earned).length}
            active={office.active}
            doneToday={office.doneToday}
            onArrive={onArrive}
          />
        )}
      </div>

      <Hud xp={xp.total} lvl={lvl} streak={streak(state, today)} />

      <div className="mt-10 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="m-0 text-[13px] text-muted tabular-nums">{formatDay(today)}</p>
          <h1
            id="today-h1"
            ref={h1Ref}
            tabIndex={-1}
            className="m-0 font-serif text-[34px] leading-[1.15] font-normal tracking-[-0.01em] min-[820px]:text-[44px]"
          >
            {cleared ? "Day cleared." : "Today’s quests"}
          </h1>
        </div>
        <p className="m-0 text-muted tabular-nums">
          <span className="font-semibold text-text">{qs.filter(questCleared).length} of {qs.length}</span> done ·{" "}
          <span className="font-semibold text-xp">+{xpToday(state, lessons, today)} XP</span> today
        </p>
      </div>
      {upNext && <p className="mt-2 mb-0 text-muted tabular-nums">{upNext}</p>}
      {storageOk && !signedIn && isFirstRun(state) && (
        <p className="mt-2 mb-0 text-[13px] text-muted">
          Progress is saved in this browser only. {CAN_BE_CLEARED} To keep a copy,{" "}
          {sync ? "sign in to Sync on" : "export it from"}{" "}
          <a href="#/backup" className="rounded-sm text-muted underline underline-offset-2">
            Backup
          </a>
          .
        </p>
      )}
      <p role="status" className="m-0 text-[13px]">
        {status && <span className="mt-2 block">{status}</span>}
      </p>

      <div aria-hidden="true" className={`mt-4 grid gap-1.5 ${qs.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {qs.map((q) => (
          <span key={q.id} className={`h-1.5 rounded-full ${questCleared(q) ? "bg-text" : "bg-track"}`} />
        ))}
      </div>
      <ol
        aria-label="Today's quests"
        className={`mt-5 mb-0 grid list-none grid-cols-1 gap-4 p-0 ${qs.length === 2 ? "min-[960px]:grid-cols-2" : "min-[960px]:grid-cols-3"}`}
      >
        {warmup.kind !== "never" && (
          <WarmupQuest
            quest={questById(qs, "warmup")}
            view={warmup}
            onSkip={() => setWarmupSkipped(true)}
            onUnskip={() => setWarmupSkipped(false)}
            onGo={walkThen("warmup")}
          />
        )}
        <NeetCodeQuest quest={neetcodeQ} today={today} onStatus={setStatus} withUndo={withUndo} />
        <StepQuest quest={stepQ} weeks={weeks} today={today} withUndo={withUndo} onGo={walkThen("step")} />
      </ol>
      {warmup.kind === "never" && (
        // The flashcard corner of the office still leads here.
        <p id={PANEL_ID.warmup} tabIndex={-1} className="mt-3 mb-0 text-[13px] text-muted">
          Nothing to warm up yet. Questions you miss in a Recall check come back here.
        </p>
      )}
      <p className="mt-3 mb-0 text-[13px] text-muted tabular-nums">
        {subline(state, today)}
      </p>

      <div className="mt-10 grid grid-cols-1 gap-4 min-[820px]:grid-cols-12">
        <TrophyShelf badges={allBadges} xp={xp} />
        <RoadmapStrip weeks={weeks} done={tickedSteps(state).length} here={here} boss={nextBoss(weeks)} />
      </div>
      {undoLine}
    </section>
  );
}

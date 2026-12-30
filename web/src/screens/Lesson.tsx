// Lesson page (spec 4.2): one Lesson in a 680 px reading column.
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { useAppState, useStore } from "../StateProvider";
import { lessonById, lessons, type BodySection, type Lesson as LessonData, type LinkRef } from "../content/lessons";
import { ROADMAP } from "../content/roadmap";
import { finishLesson, marksLeft, nextLesson, resumeSection } from "../logic/lesson";
import { advanceAt, currentSection, finishHint, lessonSections, setMark, tracksPosition, type SectionRef } from "../logic/lessonPage";
import type { Mark } from "../logic/state";
import { dayOf } from "../logic/dates";
import { flash } from "../flash";
import { BodyHtml, InlineHtml } from "../components/lesson/Html";
import { RecallCard } from "../components/lesson/RecallCard";
import { SectionStrip, jumpTo, sectionId } from "../components/lesson/SectionStrip";
import { markJump } from "../logic/scrollChrome";
import { Callout, Checklist, Reveal, SayIt, TradeoffPanels } from "../components/lesson/Sections";
import { sectionH2 } from "../components/lesson/ui";
import { primary } from "../components/ui";

const h1 = "font-serif text-[34px] leading-[1.15] font-normal tracking-[-0.01em] min-[820px]:text-[40px]";
const SAVE_EVERY_MS = 1000;

/** `recall`: open at the Recall check (the link on Today after a Step). */
export function Lesson({ id, recall }: { id: string; recall?: boolean }) {
  const lesson = lessonById(id);
  // key: a different Lesson, or the same one at its other address, starts with fresh reveals, practice marks and scroll tracking.
  return lesson ? <LessonPage key={`${lesson.id}${recall ? "/recall" : ""}`} lesson={lesson} recall={recall} /> : <NotWritten id={id} />;
}

function NotWritten({ id }: { id: string }) {
  const title = ROADMAP.lessons.find((l) => l.id === id)?.title ?? "Lesson";
  return (
    <section aria-labelledby="lesson-h1" className="mx-auto max-w-[680px]">
      <p className="mt-0 mb-6 text-[13px]">
        <a href="#/" className="rounded-sm text-muted hover:text-text">
          ← Today
        </a>
      </p>
      <h1 id="lesson-h1" className={`${h1} mt-0 mb-2`}>
        {title}
      </h1>
      <p className="text-muted">
        This Lesson isn't written yet.{" "}
        <a href="#/roadmap" className="rounded-sm text-text underline">
          System Design
        </a>
      </p>
    </section>
  );
}

/**
 * Tracks the section being read (for the strip) and saves the furthest one reached
 * as `lessons[id].at`, at most once a second (spec 4.2 "Reading position"). Opened at its Recall check
 * (`recall`), the Lesson was not read up to there, so that visit saves no position.
 */
function useReadingPosition(lesson: LessonData, sections: readonly SectionRef[], recall: boolean): number {
  const store = useStore();
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const tops = sections.map((s) => document.getElementById(sectionId(s.key))?.getBoundingClientRect().top ?? Infinity);
      const doc = document.documentElement;
      const atBottom = window.scrollY > 0 && window.innerHeight + window.scrollY >= doc.scrollHeight - 2;
      setCurrent(currentSection(tops, window.innerHeight, atBottom));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  // Furthest section seen since opening; written by a throttled save.
  const reached = useRef(0);
  const lastSave = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = useRef(() => {});
  save.current = () => {
    timer.current = undefined;
    lastSave.current = Date.now();
    const key = sections[reached.current].key;
    store.update((s) => (tracksPosition(s, lesson, lessons) ? advanceAt(s, lesson.id, sections, key) : s));
  };

  // Also runs when tracking starts (first mark on a Lesson ahead), to save what was already read.
  const track = tracksPosition(useAppState().state, lesson, lessons) && !recall;
  useEffect(() => {
    reached.current = Math.max(reached.current, current);
    if (!track || timer.current !== undefined) return; // a scheduled save will use `reached`
    const wait = lastSave.current + SAVE_EVERY_MS - Date.now();
    if (wait <= 0) save.current();
    else timer.current = setTimeout(() => save.current(), wait);
  }, [current, track]);

  // Leaving the page writes a pending save at once.
  useEffect(
    () => () => {
      if (timer.current === undefined) return;
      clearTimeout(timer.current);
      save.current();
    },
    [],
  );

  return current;
}

function LessonPage({ lesson, recall }: { lesson: LessonData; recall?: boolean }) {
  const store = useStore();
  const { state } = useAppState();
  const sections = useMemo(() => lessonSections(lesson), [lesson]);
  const current = useReadingPosition(lesson, sections, recall === true);
  const doneOn = state.lessons[lesson.id]?.done;

  // Re-reading a done Lesson: the Recall check works for practice but writes nothing.
  const [practice, setPractice] = useState<Record<string, Mark>>({});
  const marks: Record<string, Mark> = doneOn ? practice : (state.lessons[lesson.id]?.marks ?? {});
  const mark = (qid: string, m: Mark | null) => {
    if (!doneOn) return store.update((s) => setMark(s, lesson.id, qid, m, nextLesson(s, lessons)?.id === lesson.id));
    setPractice((p) => {
      const next = { ...p };
      if (m === null) delete next[qid];
      else next[qid] = m;
      return next;
    });
  };

  // Open at the Recall check when the link asks for it; else reopen a half-read Lesson at its saved section (once, on open).
  useEffect(() => {
    if (recall) {
      const frame = requestAnimationFrame(() => jumpTo("recall"));
      return () => cancelAnimationFrame(frame);
    }
    const at = resumeSection(store.getSnapshot().state, lesson.id);
    if (!at) return;
    const frame = requestAnimationFrame(() => {
      markJump();
      document.getElementById(sectionId(at))?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [store, lesson.id, recall]);

  const stage = ROADMAP.stages.find((s) => s.n === lesson.stage);
  const total = ROADMAP.lessons.length;
  const left = marksLeft(state, lesson);
  const hintId = useId();

  const finish = () => {
    if (doneOn || left > 0) return;
    const today = dayOf(new Date());
    store.update((s) => finishLesson(s, lesson, today) ?? s);
    flash(`Lesson ${lesson.order} done.`);
    window.location.hash = "#/";
  };

  const body = (key: BodySection["key"]) => lesson.sections.find((s) => s.key === key);

  const content = (s: SectionRef) => {
    switch (s.key) {
      case "recall":
        return (
          <ol className="m-0 flex list-none flex-col gap-[10px] p-0">
            {lesson.recall.map((q, i) => (
              <RecallCard key={q.id} n={i + 1} question={q} mark={marks[q.id]} onMark={(m) => mark(q.id, m)} />
            ))}
          </ol>
        );
      case "say":
        return <SayIt prompt={lesson.interview.prompt} points={lesson.interview.points} />;
      case "prompt":
        return (
          <Callout>
            <p className="m-0">
              <InlineHtml html={lesson.interview.prompt} />
            </p>
          </Callout>
        );
      case "checklist":
        return <Checklist points={lesson.interview.points} />;
      case "answer": {
        const sec = body("answer");
        return sec && <Reveal label="Show model answer"><BodyHtml section={sec} /></Reveal>;
      }
      default: {
        const sec = body(s.key);
        if (!sec) return null;
        return (
          <>
            <BodyHtml section={sec} />
            {sec.key === "tradeoffs" && <TradeoffPanels useWhen={sec.useWhen ?? []} avoidWhen={sec.avoidWhen ?? []} />}
          </>
        );
      }
    }
  };

  return (
    <article aria-labelledby="lesson-h1" className="mx-auto max-w-[680px]">
      <p className="mt-0 mb-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px]">
        <a href="#/" className="rounded-sm text-muted hover:text-text">
          ← Today
        </a>
        <span className="text-muted tabular-nums">
          Stage {lesson.stage}
          {stage && ` · ${stage.title}`} · {lesson.minutes} min
        </span>
      </p>

      <SectionStrip lessonId={lesson.id} sections={sections} current={current} />

      <h1 id="lesson-h1" className={`${h1} mt-0 mb-2`}>
        {lesson.title}
      </h1>
      <p className="mt-0 mb-0 text-muted">
        <span className="tabular-nums">
          Lesson {lesson.order} of {total}
        </span>{" "}
        · Primer: <LinkList links={lesson.primer} />
      </p>
      {lesson.links.length > 0 && (
        <p className="mt-1 mb-0 text-muted">
          Further reading: <LinkList links={lesson.links} />
        </p>
      )}

      {sections.map((s) => (
        <section key={s.key} aria-labelledby={sectionId(s.key)}>
          <h2 id={sectionId(s.key)} tabIndex={-1} className={sectionH2}>
            {s.title}
          </h2>
          {content(s)}
        </section>
      ))}

      {doneOn ? (
        <p className="mt-10 mb-0 text-muted tabular-nums">Done on {doneOn}</p>
      ) : (
        <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            aria-disabled={left > 0}
            aria-describedby={left > 0 ? hintId : undefined}
            className={`${primary} ${left > 0 ? "cursor-not-allowed opacity-45" : ""}`}
            onClick={finish}
          >
            Finish lesson
          </button>
          {left > 0 && (
            <span id={hintId} className="text-[13px] text-muted tabular-nums">
              {finishHint(lesson.recall.length, left)}
            </span>
          )}
        </div>
      )}
    </article>
  );
}

/** Outbound links, comma separated, opening in a new tab (spec 4). */
function LinkList({ links }: { links: readonly LinkRef[] }) {
  return (
    <>
      {links.map((l, i) => (
        <Fragment key={l.url}>
          {i > 0 && ", "}
          <a href={l.url} target="_blank" rel="noopener noreferrer" className="rounded-sm text-text underline">
            {l.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </Fragment>
      ))}
    </>
  );
}

// Roadmap (spec 4.4): the Video plan as a day-by-day timeline, one world per calendar week of the learner's
// dates. Design and redo Steps are mini-bosses, the last main Step is the final boss. Steps are never locked: each
// can be ticked or unticked in place. Below it, the Lessons world map as optional reading.
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import { lessons } from "../content/lessons";
import { MapNode } from "../components/MapNode";
import { CheckIcon } from "../components/icons";
import { useUndo } from "../components/Undo";
import { useToday } from "../hooks/useToday";
import { useAppState, useStore } from "../StateProvider";
import { dayOf } from "../logic/dates";
import { bossLead, formatDay, roadmapSubline } from "../logic/today";
import { mainLink, otherLinks, tick, untick } from "../logic/videoPlan";
import { href } from "../router";
import { nextBoss, stepWeeks, worldMap, type MapNode as Node, type StepNode, type Week, type World } from "../logic/game";
import { KindTag, StepLinks } from "./today/StepParts";
import { link, pill, secondary } from "../components/ui";

/** One world on the vertical path: the badge (check once cleared), the line to the next world, and its panel. */
function PathRow({
  n,
  status,
  last,
  rowRef,
  children,
}: {
  n: number;
  status: World["status"];
  last: boolean;
  rowRef?: Ref<HTMLLIElement>;
  children: ReactNode;
}) {
  const cleared = status === "cleared";
  const current = status === "current";
  return (
    <li ref={rowRef} className="relative flex scroll-mt-4 gap-4 pb-6 last:pb-0">
      {/* Path between worlds; the badge column is hidden on phones to give the node row room. */}
      {!last && (
        <span
          aria-hidden="true"
          className={`absolute top-12 bottom-0 left-[23px] hidden w-0.5 min-[480px]:block ${cleared ? "bg-text" : "bg-track"}`}
        />
      )}
      <span
        aria-hidden="true"
        className={`relative hidden size-12 shrink-0 items-center justify-center rounded-full font-serif text-[22px] tabular-nums min-[480px]:flex ${
          cleared ? "bg-text text-on-ink" : current ? "border-2 border-accent bg-ground text-text" : "bg-surface text-muted"
        }`}
      >
        {cleared ? <CheckIcon className="size-5" /> : n}
      </span>
      <div className={`min-w-0 flex-1 rounded-panel bg-surface p-4 min-[480px]:p-5 ${current ? "ring-1 ring-control-border" : ""}`}>{children}</div>
    </li>
  );
}

/** World header (h2 and "k of n" or "Cleared"), then the node row. The path never wraps, so no connector dangles. */
function NodeRow<N extends Node | StepNode>({
  nodes,
  headId,
  node,
}: {
  nodes: N[];
  headId: string;
  node: (n: N, edge: "start" | "end" | null) => ReactNode;
}) {
  return (
    <ol
      aria-labelledby={headId}
      className={`m-0 mt-4 flex list-none items-center p-0 ${nodes.some((n) => n.here) ? "pt-7" : ""} ${nodes.some((n) => n.boss === "final") ? "pb-6" : ""}`}
    >
      {nodes.map((n, i) => (
        <li key={n.id} className="flex min-w-0 items-center">
          {i > 0 && (
            <span
              aria-hidden="true"
              className={`h-0.5 w-2 min-[480px]:w-4 min-[640px]:w-8 ${nodes[i - 1].status === "done" ? "bg-text" : "bg-track"}`}
            />
          )}
          {node(n, i === 0 ? "start" : i === nodes.length - 1 ? "end" : null)}
        </li>
      ))}
    </ol>
  );
}

function WorldHead({ id, title, sub, done, total }: { id: string; title: string; sub: string; done: number; total: number }) {
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="m-0 font-serif text-[22px] leading-tight font-normal">
          {title}
        </h2>
        <span className="text-[13px] text-muted tabular-nums">{done === total ? "Cleared" : `${done} of ${total}`}</span>
      </div>
      <p className="m-0 text-[13px] text-muted tabular-nums">{sub}</p>
    </>
  );
}

/** One Step in the timeline: Done checkbox (ticks or unticks in place), the title as a link to the Step, kind, date and any further links. */
function StepRow({ n, onTick }: { n: StepNode; onTick: (n: StepNode, done: boolean) => void }) {
  const main = mainLink(n);
  const done = n.status === "done";
  return (
    <li className={`border-t border-border py-3 ${n.here ? "-mx-3 rounded-card border-transparent bg-ground px-3" : ""}`}>
      <div className="flex items-start gap-3">
        <input
          id={`step-${n.id}`}
          type="checkbox"
          checked={done}
          onChange={(e) => onTick(n, e.target.checked)}
          aria-label={`Done: Step ${n.order}, ${n.title}`}
          className="mt-0.5 size-5 shrink-0 cursor-pointer accent-text"
        />
        <div className="min-w-0 flex-1">
          <p className={`m-0 ${done ? "text-muted" : ""}`}>
            <span className="tabular-nums">Step {n.order}:</span>{" "}
            {main ? (
              <a
                href={main.href}
                {...(main.external && { target: "_blank", rel: "noopener noreferrer" })}
                className={done ? "rounded-sm underline underline-offset-2" : link}
              >
                {n.title}
                {main.external && <span className="sr-only"> (opens in a new tab)</span>}
              </a>
            ) : (
              n.title
            )}
            <span className="sr-only">{done ? ", done" : ""}</span>
          </p>
          <p className="m-0 mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted tabular-nums">
            <KindTag step={n} />
            {formatDay(n.date)}
            {n.here && <span className="rounded-full bg-text px-2 py-0.5 text-[11px] font-semibold text-on-ink">Next</span>}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <StepLinks step={n} links={otherLinks(n)} />
          </div>
        </div>
      </div>
    </li>
  );
}

function WeekRow({
  w,
  last,
  rowRef,
  onTick,
}: {
  w: Week;
  last: boolean;
  rowRef?: Ref<HTMLLIElement>;
  onTick: (n: StepNode, done: boolean) => void;
}) {
  const headId = useId();
  const first = w.nodes[0].date;
  const end = w.nodes[w.nodes.length - 1].date;
  return (
    <PathRow n={w.n} status={w.status} last={last} rowRef={rowRef}>
      <WorldHead
        id={headId}
        title={`Week ${w.n}`}
        sub={first === end ? formatDay(first) : `${formatDay(first)} to ${formatDay(end)}`}
        done={w.done}
        total={w.nodes.length}
      />
      <NodeRow nodes={w.nodes} headId={headId} node={(n, edge) => <MapNode n={n} noun="Step" href={null} edge={edge} />} />
      <ol aria-label={`Week ${w.n} Steps`} className="m-0 mt-4 list-none p-0">
        {w.nodes.map((n) => (
          <StepRow key={n.id} n={n} onTick={onTick} />
        ))}
      </ol>
    </PathRow>
  );
}

function lessonTag(n: Node): string | null {
  if (n.status === "unwritten") return "Not written yet";
  if (n.status === "resume") return "Resume";
  return null;
}

/** One Stage of Lessons (optional reading): node row and title list, every written Lesson a link. */
function LessonWorld({ w, last }: { w: World; last: boolean }) {
  const headId = useId();
  const lessonHref = (n: Node) => (n.status === "unwritten" ? null : href({ name: "lesson", id: n.id }));
  return (
    <PathRow n={w.n} status={w.status} last={last}>
      <WorldHead id={headId} title={`Stage ${w.n} · ${w.short}`} sub={w.title} done={w.done} total={w.nodes.length} />
      <NodeRow nodes={w.nodes} headId={headId} node={(n, edge) => <MapNode n={n} noun="Lesson" href={lessonHref(n)} edge={edge} />} />
      {/* Titles for sighted readers; the nodes above carry the same names for keyboard and screen readers. */}
      <ol aria-hidden="true" className="m-0 mt-4 grid list-none gap-x-6 p-0 text-[13px] min-[640px]:grid-cols-2">
        {w.nodes.map((n) => {
          const t = lessonTag(n);
          const to = lessonHref(n);
          const body = (
            <>
              <span className="w-5 shrink-0 text-muted tabular-nums">{n.order}</span>
              <span className={`min-w-0 flex-1 ${n.status === "done" ? "text-muted" : ""}`}>
                {n.title}
                {n.status === "done" && <CheckIcon className="ml-1 inline size-3 align-[-1px]" />}
              </span>
              {t && <span className={pill}>{t}</span>}
              {n.minutes !== null && <span className="shrink-0 text-muted tabular-nums">{n.minutes} min</span>}
            </>
          );
          return (
            <li key={n.id} className="border-t border-border py-1.5">
              {to === null ? (
                <span className="flex items-baseline gap-2 text-muted">{body}</span>
              ) : (
                <a href={to} tabIndex={-1} className="flex items-baseline gap-2 text-text no-underline hover:underline">
                  {body}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </PathRow>
  );
}

/** Lessons as optional reading: the Stage world map, collapsed until asked for. */
function OptionalReading() {
  const { state } = useAppState();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  // No "You are here" on Lessons: the Steps above are the path. Built only while shown.
  const worlds = open ? worldMap(state, lessons) : [];
  return (
    <section aria-labelledby={`${panelId}-h`} className="mt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${panelId}-h`} className="m-0 font-serif text-[26px] leading-tight font-normal">
          Optional reading: Lessons
        </h2>
        <button type="button" className={secondary} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
          {open ? "Hide Lessons" : "Show Lessons"}
        </button>
      </div>
      <p className="mt-1 mb-0 text-[13px] text-muted">
        Short reads from the system-design-primer, with Recall checks. Each Step links the Lessons that go with it.
      </p>
      <div id={panelId} hidden={!open}>
        <ol aria-label="Lessons by Stage" className="mt-6 mb-0 list-none p-0">
          {worlds.map((w, i) => (
            <LessonWorld key={w.n} w={w} last={i === worlds.length - 1} />
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Roadmap() {
  const store = useStore();
  const { state } = useAppState();
  const today = useToday();
  const { withUndo, undoLine } = useUndo();
  const weeks = stepWeeks(state, today);
  const current = weeks.find((w) => w.status === "current");
  const here = weeks.flatMap((w) => w.nodes).find((n) => n.here);
  const boss = nextBoss(weeks);
  const mainDone = !here || here.extra === true; // only extras are left
  const rowRef = useRef<HTMLLIElement | null>(null);

  // Bring the week with the next Step into view once, on open (no scroll when already visible).
  useEffect(() => {
    rowRef.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, []);

  const onTick = (n: StepNode, done: boolean) => {
    if (done) return store.update((s) => tick(s, n.id, dayOf(new Date())));
    withUndo("videos", n.id, (s) => untick(s, n.id), `Step ${n.order} unticked.`, () => document.getElementById(`step-${n.id}`));
  };

  return (
    <section aria-labelledby="roadmap-h1">
      <h1
        id="roadmap-h1"
        className="m-0 font-serif text-[34px] leading-[1.15] font-normal tracking-[-0.01em] min-[820px]:text-[44px]"
      >
        System Design
      </h1>
      <p className="mt-2 mb-0 text-muted tabular-nums">{roadmapSubline(state, today)}</p>
      {current && here && !mainDone && (
        <p className="mt-1 mb-0 text-muted tabular-nums">
          You are here: <span className="text-text">Week {current.n}, Step {here.order}</span>.{" "}
          {boss && `${bossLead(boss.inSteps)}Step ${boss.node.order}, ${boss.node.title}.`}
        </p>
      )}
      {mainDone && <p className="mt-1 mb-0 font-medium">All worlds cleared.{here && " The extras are optional."}</p>}
      <ol aria-label="Video plan by week" className="mt-8 mb-0 list-none p-0">
        {weeks.map((w, i) => (
          <WeekRow
            key={w.n}
            w={w}
            last={i === weeks.length - 1}
            rowRef={w.status === "current" ? rowRef : undefined}
            onTick={onTick}
          />
        ))}
      </ol>
      <OptionalReading />
      {undoLine}
    </section>
  );
}

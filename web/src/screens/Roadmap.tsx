// Roadmap (spec 4.4) as a world map (#57): Stages are worlds on a vertical path, design Lessons are
// mini-bosses, Lesson 31 is the final boss. Every written Lesson is a link (soft lock).
import { useEffect, useId, useRef, type Ref } from "react";
import { lessons } from "../content/lessons";
import { MapNode } from "../components/MapNode";
import { CheckIcon } from "../components/icons";
import { useToday } from "../hooks/useToday";
import { useAppState } from "../StateProvider";
import { nextLesson } from "../logic/lesson";
import { TOTAL_LESSONS } from "../logic/pace";
import { lessonsDone, roadmapSubline } from "../logic/today";
import { isHostedCopy } from "../logic/hosted";
import { nextBoss, worldMap, type MapNode as Node, type World } from "../logic/game";

const pill = "rounded-full bg-ground px-2 py-0.5 text-[12px] text-muted";

function tag(n: Node): string | null {
  if (n.status === "unwritten") return "Not written yet";
  if (n.status === "resume") return "Resume";
  if (n.here) return "Next";
  return null;
}

function WorldRow({ w, last, rowRef }: { w: World; last: boolean; rowRef?: Ref<HTMLLIElement> }) {
  const headId = useId();
  const cleared = w.status === "cleared";
  const current = w.status === "current";
  const hasFinal = w.nodes.some((n) => n.boss === "final");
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
        {cleared ? <CheckIcon className="size-5" /> : w.n}
      </span>
      <div className={`min-w-0 flex-1 rounded-panel bg-surface p-5 ${current ? "ring-1 ring-control-border" : ""}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id={headId} className="m-0 font-serif text-[22px] leading-tight font-normal">
            World {w.n} · {w.short}
          </h2>
          <span className="text-[13px] text-muted tabular-nums">
            {cleared ? "Cleared" : `${w.done} of ${w.nodes.length}`}
          </span>
        </div>
        <p className="m-0 text-[13px] text-muted">Stage {w.n}: {w.title}</p>

        {/* The path: never wraps, so no connector is left dangling at a line end. */}
        <ol
          aria-labelledby={headId}
          className={`m-0 mt-4 flex list-none items-center p-0 ${w.nodes.some((n) => n.here) ? "pt-7" : ""} ${hasFinal ? "pb-6" : ""}`}
        >
          {w.nodes.map((n, i) => (
            <li key={n.id} className="flex shrink-0 items-center">
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={`h-0.5 w-2 min-[480px]:w-4 min-[640px]:w-8 ${w.nodes[i - 1].status === "done" ? "bg-text" : "bg-track"}`}
                />
              )}
              <MapNode n={n} edge={i === 0 ? "start" : i === w.nodes.length - 1 ? "end" : null} />
            </li>
          ))}
        </ol>

        {/* Titles for sighted readers; the nodes above carry the same names for keyboard and screen readers. */}
        <ol aria-hidden="true" className="m-0 mt-4 grid list-none gap-x-6 p-0 text-[13px] min-[640px]:grid-cols-2">
          {w.nodes.map((n) => {
            const t = tag(n);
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
                {n.status === "unwritten" ? (
                  <span className="flex items-baseline gap-2 text-muted">{body}</span>
                ) : (
                  <a
                    href={`#/lesson/${encodeURIComponent(n.id)}`}
                    tabIndex={-1}
                    className="flex items-baseline gap-2 text-text no-underline hover:underline"
                  >
                    {body}
                  </a>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </li>
  );
}

export function Roadmap() {
  const { state } = useAppState();
  const today = useToday();
  const next = nextLesson(state, lessons);
  const worlds = worldMap(state, lessons, next?.id ?? null);
  const current = worlds.find((w) => w.status === "current");
  const boss = nextBoss(worlds, next?.order ?? null);
  const rowRef = useRef<HTMLLIElement | null>(null);

  // Bring the world with the next Lesson into view once, on open (no scroll when already visible).
  useEffect(() => {
    rowRef.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, []);

  return (
    <section aria-labelledby="roadmap-h1">
      <h1
        id="roadmap-h1"
        className="m-0 font-serif text-[34px] leading-[1.15] font-normal tracking-[-0.01em] min-[820px]:text-[44px]"
      >
        Roadmap
      </h1>
      <p className="mt-2 mb-0 text-muted tabular-nums">
        {roadmapSubline(state, today, isHostedCopy(window.location))}
      </p>
      {current && next && (
        <p className="mt-1 mb-0 text-muted tabular-nums">
          You are here: <span className="text-text">World {current.n}, Lesson {next.order}</span>.{" "}
          {boss &&
            (boss.inLessons === 0
              ? `Boss fight next: Lesson ${boss.node.order}, ${boss.node.title}.`
              : `Next boss in ${boss.inLessons} Lesson${boss.inLessons === 1 ? "" : "s"}: Lesson ${boss.node.order}, ${boss.node.title}.`)}
        </p>
      )}
      {!next && lessonsDone(state) === TOTAL_LESSONS && <p className="mt-1 mb-0 font-medium">All worlds cleared.</p>}
      <ol aria-label="World map" className="mt-8 mb-0 list-none p-0">
        {worlds.map((w, i) => (
          <WorldRow key={w.n} w={w} last={i === worlds.length - 1} rowRef={w.status === "current" ? rowRef : undefined} />
        ))}
      </ol>
    </section>
  );
}

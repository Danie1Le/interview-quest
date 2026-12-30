import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { STATIONS, STATION_IDS, statusText, trophyCount, type StationId } from "./path";
import type { OfficeHandle, OfficeProps } from "./scene";

export type { StationId } from "./path";

/** Lets the host start a walk, e.g. from a quest card's link. */
export type OfficeControl = {
  /** Walk to `s`, then call onArrive(s). Returns false, doing nothing, when no walk would show
   * (no WebGL, still loading, character or station scrolled out of view, hidden tab, reduced motion, already there): the host acts at once. */
  walkTo(s: StationId): boolean;
  /** The station of the walk in progress; null when the character stands still. */
  walkingTo(): StationId | null;
};

export type OfficeSceneProps = OfficeProps & {
  /** Called when the character reaches a station the user picked; the host navigates there. */
  onArrive: (s: StationId) => void;
  ref?: Ref<OfficeControl>;
};

type GlState = "loading" | "ready" | "failed";

let warned = false;
function warnOnce(e: unknown) {
  if (warned) return;
  warned = true;
  console.warn("3D office unavailable, showing the station list only:", e);
}

/**
 * The 3D office at the top of Today (issue #58). three.js loads lazily; with no
 * WebGL the canvas is left out and the status line and station buttons still work.
 */
export function OfficeScene({ level, badges, active, doneToday, onArrive, ref }: OfficeSceneProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const handle = useRef<OfficeHandle | null>(null);
  const [gl, setGl] = useState<GlState>("loading");
  const [walkingTo, setWalkingTo] = useState<StationId | null>(null);
  const [at, setAt] = useState<StationId | null>(active);

  const props: OfficeProps = { level, badges, active, doneToday };
  const latest = useRef({ props, onArrive });
  latest.current = { props, onArrive };

  // The character idles at the next quest's station (a walk in progress still ends where it was going).
  useEffect(() => setAt(active), [active]);

  // The station of a walk in progress, so a scene failure mid-walk still arrives.
  const pending = useRef<StationId | null>(null);
  const arrive = (s: StationId) => {
    pending.current = null;
    setWalkingTo(null);
    setAt(s);
    latest.current.onArrive(s);
  };
  const go = (s: StationId) => {
    // No scene: arrive at once. Reduced motion: the scene places the character and calls back at once.
    if (!handle.current) return arrive(s);
    pending.current = s;
    setWalkingTo(s);
    handle.current.walkTo(s, () => arrive(s));
  };
  const actions = useRef({ go, arrive });
  actions.current = { go, arrive };

  useImperativeHandle(
    ref,
    () => ({
      walkTo(s) {
        if (!handle.current?.canWalk(s)) return false;
        actions.current.go(s);
        return true;
      },
      walkingTo: () => pending.current,
    }),
    [],
  );

  // Mount the scene on a canvas of its own, so a remount never reuses a lost context.
  useEffect(() => {
    const wrap = wrapRef.current!;
    let live = true;
    let h: OfficeHandle | null = null;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "block h-full w-full";
    const fail = (e: unknown) => {
      warnOnce(e);
      if (!live) return;
      h?.dispose();
      handle.current = h = null;
      canvas.remove();
      setGl("failed");
      // dispose() drops the walk's callback; finish it here, like the no-scene path.
      if (pending.current) actions.current.arrive(pending.current);
    };
    import("./scene").then(({ createOffice }) => {
      if (!live) return;
      try {
        wrap.prepend(canvas);
        h = createOffice(canvas, {
          onPick: (s) => actions.current.go(s),
          onLost: () => fail(new Error("WebGL context lost")),
        });
        handle.current = h;
        h.update(latest.current.props);
        setGl("ready");
      } catch (e) {
        fail(e);
      }
    }, fail);
    return () => {
      live = false;
      h?.dispose();
      handle.current = null;
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    handle.current?.update({ level, badges, active, doneToday });
  }, [gl, level, badges, active, doneToday]);

  const cups = trophyCount(badges);
  return (
    <section aria-label="Your office" className="overflow-hidden rounded-panel bg-surface">
      {gl !== "failed" && (
        <div ref={wrapRef} className="relative h-[260px] sm:h-[350px]">
          <p className="sr-only">
            A small 3D office with a NeetCode desk, a system design whiteboard, a flashcard corner and a trophy shelf
            holding {cups} {cups === 1 ? "trophy" : "trophies"}. Use the station buttons to walk to one.
          </p>
        </div>
      )}
      <div className="px-5 pt-3 pb-5">
        <p aria-live="polite" className="m-0 text-[13px] text-muted">
          {statusText({ walkingTo, at })}
        </p>
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
          {STATION_IDS.map((id) => {
            const done = !!doneToday[id];
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => go(id)}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-control-border bg-ground px-4 font-medium text-text"
                >
                  {done && <span aria-hidden="true">✓</span>}
                  {STATIONS[id].label}
                  {done && <span className="sr-only"> (done today)</span>}
                  {id === active && (
                    <span className="rounded-full bg-surface px-2 py-0.5 text-[12px] font-normal text-muted">
                      <span className="sr-only">, </span>Next
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

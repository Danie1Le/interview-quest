// The line with Undo after an untick, or after a Step is marked done on Today (#30).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAppState, useStore } from "../StateProvider";
import type { StateV2 } from "../logic/state";
import { canUndo, undo, type Undo } from "../logic/undo";
import { secondary } from "./ui";

interface Offer extends Undo {
  message: string;
  back: () => HTMLElement | null;
}

/** Make a change to one entry and offer Undo. `back` finds the element that gets the focus after an Undo. */
export type WithUndo = (
  kind: Undo["kind"],
  id: string,
  change: (s: StateV2) => StateV2,
  message: string,
  back: Offer["back"],
) => void;

/**
 * Undo for one screen: `withUndo` makes the change, `undoLine` shows the message. No timer: the offer stays until
 * the learner's next change here, a newer change of the same entry elsewhere, or leaving the screen.
 */
export function useUndo(): { withUndo: WithUndo; undoLine: ReactNode } {
  const store = useStore();
  const { state } = useAppState();
  const [last, setLast] = useState<Offer | null>(null);
  const focusNext = useRef<Offer["back"] | null>(null);
  const offer = last && canUndo(state, last) ? last : null;

  // Undo is for the last change only, so any other one made here ends the offer: Ctrl+Z must not skip over it.
  // Another tab's save and Sync raise a counter; those keep it. `withUndo` sets its offer after its own change.
  useEffect(() => {
    let seen = store.getSnapshot();
    return store.subscribe(() => {
      const { external, synced } = seen;
      seen = store.getSnapshot();
      if (seen.external === external && seen.synced === synced) setLast(null);
    });
  }, [store]);

  const withUndo: WithUndo = (kind, id, change, message, back) => {
    const was = store.getSnapshot().state;
    store.update(change);
    setLast({ kind, id, was, left: store.getSnapshot().state, message, back });
  };

  const takeBack = (o: Offer) => {
    store.update((s) => undo(s, o));
    setLast(null);
    focusNext.current = o.back;
  };

  // The line can open over the row it is about: bring keyboard focus above it (the room is in styles.css).
  useEffect(() => {
    const el = document.activeElement;
    if (last && el?.matches(":focus-visible")) el.scrollIntoView?.({ block: "nearest" }); // missing in jsdom
  }, [last]);

  // The Undo button is gone after it is used: once what it brought back has rendered, focus that.
  useEffect(() => {
    const back = focusNext.current;
    focusNext.current = null;
    back?.()?.focus();
  });

  // The ticked row can be hundreds of Tab stops from the button. Text fields keep their own Ctrl+Z.
  useEffect(() => {
    if (!offer) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "z") return;
      if ((e.target as HTMLElement).closest?.("textarea, input:not([type=checkbox])")) return;
      e.preventDefault();
      takeBack(offer);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const undoLine = (
    // Always mounted, so screen readers hear the message when it appears. Narrow screens: above Back to top.
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[72px] z-30 flex justify-center px-4 min-[820px]:bottom-6">
      {offer && (
        <p data-undo className="pointer-events-auto m-0 flex max-w-[480px] flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-control-border bg-surface px-4 py-2 shadow-sm">
          <span>{offer.message}</span>{" "}
          <button type="button" className={secondary} aria-keyshortcuts="Control+Z Meta+Z" onClick={() => takeBack(offer)}>
            Undo
          </button>{" "}
          <span className="text-[13px] text-muted pointer-coarse:hidden">or Ctrl+Z</span>
        </p>
      )}
    </div>
  );
  return { withUndo, undoLine };
}

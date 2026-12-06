/** Back to top shows once the reader is more than one screen down. */
export const showBackToTop = (scrollY: number, viewportH: number): boolean => scrollY > viewportH;

/** How far the reader must scroll up from the lowest point before the narrow-screen bar returns. */
const REVEAL_DELTA = 10;

/**
 * Narrow-screen top bar. `peak` is the lowest scroll position since the bar hid. Hides on scrolling down past its
 * own height; returns near the top (negative y counts, for rubber-band) or after scrolling up by REVEAL_DELTA.
 * A programmatic `jump` (scrollIntoView) keeps it hidden below the top so it never covers the target.
 */
export function barHidden(wasHidden: boolean, peak: number, y: number, barH: number, jump = false): boolean {
  if (y <= barH) return false;
  if (jump || y > peak) return true;
  return peak - y >= REVEAL_DELTA ? false : wasHidden;
}

/** The lowest point to measure the next scroll up from: follows y while shown, only rises while hidden, restarts at a jump's landing. */
export const nextPeak = (hidden: boolean, peak: number, y: number, jump: boolean): number =>
  jump || !hidden ? y : Math.max(peak, y);

let jumping = false;
/** Call just before a programmatic scroll so the top bar stays out of the way; the next scroll event clears it. */
export const markJump = (): void => {
  jumping = true;
};
/** Whether the scroll just seen was a marked jump; reads and clears the mark. */
export const takeJump = (): boolean => {
  const j = jumping;
  jumping = false;
  return j;
};

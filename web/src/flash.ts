// One-shot status message for the next screen, for example "Lesson 3 done." after Finish (spec 4.2).
// Today takes it once and shows it in its aria-live region.
let pending: string | null = null;

/** Leave a message for the next screen to announce. */
export function flash(message: string): void {
  pending = message;
}

/** Take the pending message, if any. Clears it. */
export function takeFlash(): string | null {
  const m = pending;
  pending = null;
  return m;
}

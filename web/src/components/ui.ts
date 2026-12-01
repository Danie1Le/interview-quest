// Shared class names (spec 10.3): pill buttons, text buttons and panel parts for Today, dialogs, Lesson and Warm-up.
const btn = "inline-flex h-10 cursor-pointer items-center justify-center rounded-full px-5 font-medium no-underline";
export const primary = `${btn} border-0 bg-text text-on-ink`;
export const secondary = `${btn} border border-control-border bg-ground text-text`;
/** Text button in --muted (Skip today, Not today, Dismiss). */
export const textBtn =
  "inline-flex h-10 cursor-pointer items-center border-0 bg-transparent px-2 font-medium text-muted underline underline-offset-2";
export const panel = "rounded-panel bg-surface p-6";
/** Panel label, an h2 styled 13 px muted. */
export const label = "m-0 mb-3 text-[13px] leading-[1.55] font-normal text-muted";
export const pill = "inline-block rounded-full bg-ground px-2 py-0.5 text-[12px] text-muted";
/** Row list item: 12 px vertical padding, rule above all but the first. */
export const row = "py-3 border-t border-border first:border-t-0";
export const link = "rounded-sm text-text underline underline-offset-2";

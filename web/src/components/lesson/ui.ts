// Shared class strings for the Lesson page (spec 10.3, 10.4).

const btn = "inline-flex h-10 cursor-pointer items-center rounded-full px-5 font-medium";
export const primaryBtn = `${btn} border-0 bg-text text-on-ink`;
export const secondaryBtn = `${btn} border border-control-border bg-ground text-text`;
/** Text button: no fill. `accentText` only for Show answer / Show model answer (teal list, 10.1). */
const textBtn = "inline-flex min-h-10 cursor-pointer items-center rounded-sm border-0 bg-transparent p-0 font-medium";
export const accentTextBtn = `${textBtn} text-accent`;
export const mutedTextBtn = `${textBtn} text-muted underline`;

/** Section h2: Newsreader 22 px / 1.3, weight 500, 40 px above. Clears the sticky strip on jump. */
export const sectionH2 = "mt-10 mb-2 scroll-mt-14 font-serif text-[22px] leading-[1.3] font-medium focus:outline-none";

/**
 * Markdown output from the build-time loader: paragraphs, lists, code, tables, links.
 * Tailwind's preflight strips list and margin styles, so they come back here.
 */
export const prose = [
  "[&_p]:my-3 [&_strong]:font-semibold",
  "[&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1",
  "[&_a]:text-text [&_a]:underline",
  "[&_code]:rounded [&_code]:bg-surface [&_code]:px-1 [&_code]:text-[0.92em]",
  "[&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-card [&_pre]:bg-surface [&_pre]:px-5 [&_pre]:py-4 [&_pre_code]:p-0",
  "[&_table]:my-4 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:tabular-nums",
  "[&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_th]:font-semibold [&_td]:border-t [&_td]:border-border [&_td]:py-2 [&_td]:pr-4",
  "[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-semibold",
  "[&_blockquote]:my-3 [&_blockquote]:border-l-[3px] [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-muted",
].join(" ");

/** Inline code inside a `--surface` card would vanish on a `--surface` background. */
export const onSurface = "[&_code]:rounded [&_code]:bg-ground [&_code]:px-1 [&_code]:text-[0.92em] [&_a]:text-text [&_a]:underline [&_strong]:font-semibold";

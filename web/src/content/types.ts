// Lesson types shared by the build-time loader and the app (spec section 5).
// Runtime-safe: no Node, no yaml, no marked. Anything imported by the app
// from src/content/ must stay that way so the parsers never reach the bundle.

/** HTML rendered from Markdown at build time. Trusted: it comes from content/lessons/. */
export type Html = string;

export type LessonKind = "concept" | "design" | "mock";

/** Lesson and question id format (spec 5.1). */
export const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Video plan Step kinds: `watch` a video; `your-turn` design it on a Board before the mock;
 * `redo` a design from memory; `review`. Shared by the app and the content check.
 */
export const STEP_KINDS = ["watch", "your-turn", "redo", "review"] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** Design (`your-turn`) and `redo` Steps are done on a Board (spec 4.7) and have no links. */
export function hasBoard(kind: unknown): boolean {
  return kind === "your-turn" || kind === "redo";
}

/** Body sections that come from a `## ` heading (5.2). Recall check and Say it come from frontmatter. */
export type BodySectionKey = "idea" | "problem" | "estimates" | "picture" | "tradeoffs" | "answer";

export interface LinkRef {
  label: string;
  url: string;
}

export interface RecallQuestion {
  /** Unique within the Lesson. Global id is `<lesson-id>#<id>`. */
  id: string;
  q: Html; // inline HTML
  a: Html; // inline HTML
}

export interface Interview {
  prompt: Html; // inline HTML
  points: Html[]; // inline HTML each
}

export type Diagram =
  /** Rendered client-side. `code` is the block as written (classDefs not yet appended). */
  | { type: "mermaid"; code: string; alt: string | null }
  /** Escape hatch: hand-drawn SVG from content/diagrams/, inlined at build time. */
  | { type: "svg"; svg: string; alt: string };

export interface BodySection {
  key: BodySectionKey;
  title: string;
  /**
   * Section body as HTML, without its heading. Each diagram is replaced by a
   * slot comment `<!--diagram:N-->` (N indexes `diagrams`); see `splitDiagrams`.
   * For `tradeoffs`, the Use when / Avoid when subsections are removed and
   * given as `useWhen` / `avoidWhen` instead.
   */
  html: Html;
  diagrams: Diagram[];
  useWhen?: Html[]; // tradeoffs only: one inline HTML string per bullet
  avoidWhen?: Html[]; // tradeoffs only
}

export interface Lesson {
  id: string;
  stage: number;
  /** Position in content/roadmap.json, 1-31. */
  order: number;
  kind: LessonKind;
  title: string;
  minutes: number;
  summary: string;
  primer: LinkRef[];
  links: LinkRef[];
  /** Empty for `mock`. */
  recall: RecallQuestion[];
  interview: Interview;
  /** Known H2 sections for the kind, in file order. Unknown H2s are dropped. */
  sections: BodySection[];
}

const SLOT = /<!--diagram:(\d+)-->/;

/** Slot comment the loader puts where diagram N sat in a section's HTML. */
export function diagramSlot(n: number): string {
  return `<!--diagram:${n}-->`;
}

/** Split section HTML at its diagram slots: strings are HTML, numbers index `section.diagrams`. */
export function splitDiagrams(html: Html): (Html | number)[] {
  const parts = html.split(SLOT); // capture group puts the index at odd positions
  return parts
    .map((p, i) => (i % 2 === 1 ? Number(p) : p))
    .filter((p) => p !== "");
}

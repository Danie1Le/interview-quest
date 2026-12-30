// Build-time Lesson loader (spec section 5). Node only: reads content/,
// parses frontmatter with `yaml` and the body with `marked`, and runs every
// synchronous lint rule in 5.4. The Mermaid parse check is async and lives in
// lint.ts. Never import this file from app code: yaml and marked must stay out
// of the bundle.
//
// Imports use `.ts` extensions so `node --experimental-strip-types` can run
// lint.ts (and therefore this file) directly.

import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { Marked, Renderer, type Token, type Tokens } from "marked";
import {
  diagramSlot,
  hasBoard,
  ID_RE,
  STEP_KINDS,
  type BodySection,
  type BodySectionKey,
  type Diagram,
  type Html,
  type Interview,
  type Lesson,
  type LessonKind,
  type LinkRef,
  type RecallQuestion,
} from "./types.ts";

export interface Diagnostic {
  file: string; // file name inside the lessons folder, e.g. "08-load-balancers.md"
  level: "error" | "warning";
  message: string;
}

export interface RoadmapEntry {
  id: string;
  title: string;
  stage: number;
  order: number; // 1-based position across all Stages
}

export interface SourceFile {
  name: string;
  text: string;
}

export interface MermaidBlock {
  file: string;
  code: string;
}

export interface LoadResult {
  /** Lessons with no errors, sorted by order. */
  lessons: Lesson[];
  diagnostics: Diagnostic[];
  /** Every Mermaid block found, for the async `mermaid.parse` check in lint.ts. */
  mermaid: MermaidBlock[];
  /** Distinct roadmap ids that have a file. */
  written: number;
  /** Lessons in the roadmap. */
  total: number;
}

const FILE_RE = /^(\d{2})-(.+)\.md$/;
const PRIMER_PREFIX = "https://github.com/donnemartin/system-design-primer";
const KINDS: readonly LessonKind[] = ["concept", "design", "mock"];
const MAX_INTRO_WORDS = 250;

/** Required H2 headings per kind, in order (5.2), with their section key. */
const HEADINGS: Record<LessonKind, readonly (readonly [string, BodySectionKey])[]> = {
  concept: [
    ["Idea", "idea"],
    ["Picture it", "picture"],
    ["Trade-offs", "tradeoffs"],
  ],
  design: [
    ["The problem", "problem"],
    ["Estimates", "estimates"],
    ["Picture it", "picture"],
    ["Trade-offs", "tradeoffs"],
  ],
  mock: [["Model answer", "answer"]],
};

// Outbound links open in a new tab and say so (spec section 4, global a11y rules).
const md = new Marked({
  gfm: true,
  renderer: {
    link(token) {
      const html = Renderer.prototype.link.call(this, token);
      return /^https?:\/\//i.test(token.href)
        ? html
            .replace(/^<a /, '<a target="_blank" rel="noopener noreferrer" ')
            .replace(/<\/a>$/, '<span class="sr-only"> (opens in a new tab)</span></a>')
        : html;
    },
  },
});

const inline = (s: string): Html => md.parseInline(s.trim(), { async: false });

/** Read `content/roadmap.json` into a flat, ordered list. Throws on a malformed file. */
export function readRoadmap(file: string): RoadmapEntry[] {
  const raw: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
  const stages = isRecord(raw) && Array.isArray(raw.stages) ? raw.stages : null;
  if (!stages) throw new Error(`${file}: expected { stages: [...] }`);
  const out: RoadmapEntry[] = [];
  for (const s of stages) {
    if (!isRecord(s) || typeof s.n !== "number" || !Array.isArray(s.lessons)) {
      throw new Error(`${file}: malformed Stage`);
    }
    for (const l of s.lessons) {
      if (!isRecord(l) || typeof l.id !== "string" || typeof l.title !== "string") {
        throw new Error(`${file}: malformed Lesson in Stage ${s.n}`);
      }
      out.push({ id: l.id, title: l.title, stage: s.n, order: out.length + 1 });
    }
  }
  return out;
}

/**
 * Check `content/videos.json` (the Video plan): unique kebab-case ids, a known kind, a title,
 * https links (none on Board Steps, at least one on video Steps) and related Lessons on the Roadmap.
 * Extras come last and at least one main Step is needed. Returns one error message per problem; empty when the file is good.
 */
export function checkVideos(raw: unknown, roadmap: readonly RoadmapEntry[]): string[] {
  if (!isRecord(raw) || !Array.isArray(raw.steps)) return ["expected { steps: [...] }"];
  const lessonIds = new Set(roadmap.map((e) => e.id));
  const seen = new Set<string>();
  const errors: string[] = [];
  let afterExtra = false;
  raw.steps.forEach((s: unknown, i) => {
    const err = (m: string) => errors.push(`Step ${i + 1}: ${m}`);
    if (!isRecord(s)) return err("must be an object");
    const { id, kind, title, links, lessons, extra } = s;
    if (typeof id !== "string" || !ID_RE.test(id)) err(`id ${JSON.stringify(id)} is not kebab-case`);
    else if (seen.has(id)) err(`duplicate id "${id}"`);
    else seen.add(id);
    if (typeof kind !== "string" || !(STEP_KINDS as readonly string[]).includes(kind)) {
      err(`kind ${JSON.stringify(kind)} is not one of ${STEP_KINDS.join(", ")}`);
    }
    if (typeof title !== "string" || title.trim() === "") err("title must be a non-empty string");
    const linkOk = (l: unknown) =>
      isRecord(l) && typeof l.label === "string" && l.label !== "" && typeof l.url === "string" && l.url.startsWith("https://");
    const board = hasBoard(kind);
    if (!Array.isArray(links) || !links.every(linkOk)) err("links must be {label, url} with an https:// url");
    else if (board && links.length > 0) err(`a ${kind} Step has no links`);
    else if (!board && links.length === 0) err(`a ${kind} Step needs at least one link`);
    if (!Array.isArray(lessons)) err("lessons must be an array of Lesson ids");
    else for (const l of lessons) if (!lessonIds.has(l)) err(`Lesson ${JSON.stringify(l)} is not in content/roadmap.json`);
    if (extra !== undefined && typeof extra !== "boolean") err("extra must be true or false");
    if (extra === true) afterExtra = true;
    else if (afterExtra) err(`main Step ${JSON.stringify(id)} comes after an extra Step`);
  });
  if (!raw.steps.some((s) => isRecord(s) && s.extra !== true)) errors.push("needs at least one main Step (not an extra)");
  return errors;
}

/** Load and check every `content/lessons/*.md`. A missing or empty lessons folder is fine. */
export function loadLessons(contentDir: string): LoadResult {
  const roadmap = readRoadmap(path.join(contentDir, "roadmap.json"));
  const lessonsDir = path.join(contentDir, "lessons");
  const names = fs.existsSync(lessonsDir)
    ? fs.readdirSync(lessonsDir).filter((n) => n.endsWith(".md")).sort()
    : [];
  const files = names.map((name) => ({
    name,
    text: fs.readFileSync(path.join(lessonsDir, name), "utf8").replace(/\r\n?/g, "\n"),
  }));
  return checkLessons(files, { roadmap, lessonsDir });
}

/**
 * Parse and check Lesson sources against the roadmap. `lessonsDir` is where
 * the files live; escape-hatch SVG paths resolve against it.
 */
export function checkLessons(
  files: readonly SourceFile[],
  ctx: { roadmap: readonly RoadmapEntry[]; lessonsDir: string },
): LoadResult {
  const diagnostics: Diagnostic[] = [];
  const mermaid: MermaidBlock[] = [];
  const lessons: Lesson[] = [];
  const roadmapById = new Map(ctx.roadmap.map((e) => [e.id, e]));
  const idSeen = new Map<string, string>();
  const orderSeen = new Map<number, string>();
  const written = new Set<string>();

  for (const file of files) {
    const report = (level: Diagnostic["level"], message: string) =>
      diagnostics.push({ file: file.name, level, message });
    const r = checkFile(file, roadmapById, ctx.lessonsDir, report);
    mermaid.push(...r.mermaid.map((code) => ({ file: file.name, code })));

    if (r.id !== undefined) {
      const other = idSeen.get(r.id);
      if (other) report("error", `Duplicate id "${r.id}" (also in ${other})`);
      else idSeen.set(r.id, file.name);
      if (roadmapById.has(r.id)) written.add(r.id);
    }
    if (r.order !== undefined) {
      const other = orderSeen.get(r.order);
      if (other) report("error", `Duplicate order ${r.order} (also in ${other})`);
      else orderSeen.set(r.order, file.name);
    }
    if (r.lesson && !diagnostics.some((d) => d.file === file.name && d.level === "error")) {
      lessons.push(r.lesson);
    }
  }

  lessons.sort((a, b) => a.order - b.order);
  return { lessons, diagnostics, mermaid, written: written.size, total: ctx.roadmap.length };
}

/** Human-readable report, grouped by file, ending with "N of 31 Lessons written". */
export function formatReport(r: LoadResult, dirLabel = "content/lessons"): string {
  const lines: string[] = [];
  for (const file of new Set(r.diagnostics.map((d) => d.file))) {
    lines.push(`${dirLabel}/${file}`);
    for (const d of r.diagnostics.filter((x) => x.file === file)) {
      lines.push(`  ${d.level === "error" ? "error  " : "warning"}  ${d.message}`);
    }
  }
  const errors = r.diagnostics.filter((d) => d.level === "error").length;
  const warnings = r.diagnostics.length - errors;
  lines.push(`${r.written} of ${r.total} Lessons written. ${errors} errors, ${warnings} warnings.`);
  return lines.join("\n");
}

type Report = (level: Diagnostic["level"], message: string) => void;

interface FileResult {
  lesson?: Lesson; // set when every field parsed; caller drops it if any error was reported
  id?: string;
  order?: number;
  mermaid: string[];
}

function checkFile(
  file: SourceFile,
  roadmap: ReadonlyMap<string, RoadmapEntry>,
  lessonsDir: string,
  report: Report,
): FileResult {
  const err = (m: string) => report("error", m);
  const warn = (m: string) => report("warning", m);
  const result: FileResult = { mermaid: [] };

  const text = file.text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const m = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text);
  if (!m) {
    err("Missing YAML frontmatter: the file must start with a --- line and close it with another");
    return result;
  }
  let fm: unknown;
  try {
    fm = parseYaml(m[1]);
  } catch (e) {
    err(`Frontmatter is not valid YAML: ${firstLine(e)}`);
    return result;
  }
  if (!isRecord(fm)) {
    err("Frontmatter must be a YAML mapping");
    return result;
  }

  // 5.1 fields
  const f = new Fields(fm, err);
  const id = f.string("id");
  if (id !== undefined && !ID_RE.test(id)) err(`\`id\` "${id}" must match ${ID_RE}`);
  const stage = f.int("stage", 1, 8);
  const order = f.int("order", 1, 31);
  const kindRaw = f.string("kind");
  const kind = KINDS.find((k) => k === kindRaw);
  if (kindRaw !== undefined && !kind) err(`\`kind\` must be one of ${KINDS.join(", ")}`);
  const title = f.string("title");
  const minutes = f.int("minutes", 1, Infinity);
  const summary = f.string("summary");
  const primer = f.links("primer", true, (url) =>
    url.startsWith(PRIMER_PREFIX) ? null : `must start with ${PRIMER_PREFIX}`,
  );
  const links = f.links("links", false, (url) => (url.startsWith("https://") ? null : "must start with https://"));
  const recall = f.recall(kind);
  const interview = f.interview();

  if (id !== undefined && ID_RE.test(id)) result.id = id;
  if (order !== undefined) result.order = order;

  // File name: NN-slug.md
  const fileMatch = FILE_RE.exec(file.name);
  if (!fileMatch) {
    err("File name must be NN-slug.md, for example 08-load-balancers.md");
  } else {
    if (id !== undefined && fileMatch[2] !== id) err(`\`id\` "${id}" does not match the file name slug "${fileMatch[2]}"`);
    if (order !== undefined && Number(fileMatch[1]) !== order) {
      err(`\`order\` ${order} does not match the file name prefix "${fileMatch[1]}"`);
    }
  }

  // content/roadmap.json
  if (id !== undefined) {
    const entry = roadmap.get(id);
    if (!entry) {
      err(`\`id\` "${id}" is not in content/roadmap.json`);
    } else {
      if (stage !== undefined && stage !== entry.stage) err(`\`stage\` is ${stage} but roadmap.json says ${entry.stage}`);
      if (order !== undefined && order !== entry.order) err(`\`order\` is ${order} but roadmap.json says ${entry.order}`);
      if (title !== undefined && title !== entry.title) err(`\`title\` is "${title}" but roadmap.json says "${entry.title}"`);
    }
  }

  // Count warnings (5.4)
  if (kind && kind !== "mock" && recall && recall.length > 0 && (recall.length < 3 || recall.length > 5)) {
    warn(`\`recall\` has ${recall.length} questions (want 3-5)`);
  }
  if (interview && (interview.points.length < 3 || interview.points.length > 6)) {
    warn(`\`interview.points\` has ${interview.points.length} points (want 3-6)`);
  }

  // Body
  const sections = kind ? checkBody(text.slice(m[0].length), kind, lessonsDir, report, result.mermaid) : [];

  if (
    id !== undefined &&
    stage !== undefined &&
    order !== undefined &&
    kind &&
    title !== undefined &&
    minutes !== undefined &&
    summary !== undefined &&
    primer &&
    links &&
    recall &&
    interview
  ) {
    result.lesson = { id, stage, order, kind, title, minutes, summary, primer, links, recall, interview, sections };
  }
  return result;
}

function checkBody(
  body: string,
  kind: LessonKind,
  lessonsDir: string,
  report: Report,
  mermaidOut: string[],
): BodySection[] {
  const err = (m: string) => report("error", m);
  const warn = (m: string) => report("warning", m);

  const groups: { title: string; tokens: Token[] }[] = [];
  const preamble: Token[] = [];
  for (const t of md.lexer(body)) {
    if (t.type === "heading" && t.depth === 2) groups.push({ title: t.text.trim(), tokens: [] });
    else (groups.at(-1)?.tokens ?? preamble).push(t);
  }
  if (preamble.some((t) => t.type !== "space")) warn("Text before the first ## heading is not shown");

  const required = HEADINGS[kind];
  const sections: BodySection[] = [];
  const seen: string[] = [];
  let diagramCount = 0;
  for (const g of groups) {
    const def = required.find(([h]) => h === g.title);
    if (!def) {
      warn(`Unknown heading "## ${g.title}" is not shown`);
      continue;
    }
    if (seen.includes(g.title)) {
      err(`Duplicate heading "## ${g.title}"`);
      continue;
    }
    seen.push(g.title);
    const nested = { count: 0 };
    const section = buildSection(def[1], g.title, g.tokens, lessonsDir, report, mermaidOut, nested);
    const found = section.diagrams.length + nested.count;
    diagramCount += found;
    if (def[1] !== "picture" && found > 0) warn(`Diagram in "## ${g.title}": diagrams belong under "## Picture it"`);
    sections.push(section);
  }

  for (const [h] of required) if (!seen.includes(h)) err(`Missing heading "## ${h}"`);
  const expected = required.map(([h]) => h).filter((h) => seen.includes(h));
  if (expected.join("\n") !== seen.join("\n")) {
    err(`Headings out of order: want ${required.map(([h]) => `"## ${h}"`).join(", ")}`);
  }

  // Gap filled: the "exactly 1 diagram" warning applies to kinds with "## Picture it" only.
  if (kind !== "mock" && diagramCount !== 1) warn(`Found ${diagramCount} diagrams (want exactly 1)`);
  return sections;
}

function buildSection(
  key: BodySectionKey,
  title: string,
  tokens: Token[],
  lessonsDir: string,
  report: Report,
  mermaidOut: string[],
  nested: { count: number },
): BodySection {
  const err = (m: string) => report("error", m);
  const warn = (m: string) => report("warning", m);
  const section: BodySection = { key, title, html: "", diagrams: [] };

  if (key === "idea" || key === "problem") {
    const words = tokens
      .map((t) => t.raw)
      .join(" ")
      .split(/\s+/)
      .filter(Boolean).length;
    if (words > MAX_INTRO_WORDS) warn(`"## ${title}" is ${words} words (limit ${MAX_INTRO_WORDS})`);
  }

  let rest = tokens;
  if (key === "tradeoffs") {
    const lists: Record<"Use when" | "Avoid when", Html[] | undefined> = { "Use when": undefined, "Avoid when": undefined };
    let current: Html[] | undefined;
    let currentName = "";
    rest = [];
    for (const t of tokens) {
      if (t.type === "heading" && t.depth <= 3) {
        const name: string = (t as Tokens.Heading).text.trim();
        if (t.depth === 3 && (name === "Use when" || name === "Avoid when")) {
          current = lists[name] = [];
          currentName = name;
          continue;
        }
        current = undefined;
      }
      if (!current) rest.push(t);
      else if (t.type === "list") current.push(...(t as Tokens.List).items.map((i) => inline(i.text)));
      else if (t.type !== "space") warn(`Only bullets under "### ${currentName}" are shown`);
    }
    for (const name of ["Use when", "Avoid when"] as const) {
      const items = lists[name];
      if (!items) err(`"## Trade-offs" is missing "### ${name}"`);
      else if (items.length < 2 || items.length > 4) warn(`"### ${name}" has ${items.length} bullets (want 2-4)`);
    }
    section.useWhen = lists["Use when"] ?? [];
    section.avoidWhen = lists["Avoid when"] ?? [];
  }

  for (const t of rest) {
    for (const code of nestedMermaid(t)) {
      mermaidOut.push(code);
      nested.count++;
      warn("Mermaid block inside a quote or list is shown as code, not a diagram");
    }
  }

  const out: Token[] = rest.map((t) => {
    const d = toDiagram(t, lessonsDir, err, warn, mermaidOut);
    if (!d) return t;
    const slot = diagramSlot(section.diagrams.length);
    section.diagrams.push(d);
    const html: Tokens.HTML = { type: "html", raw: slot, text: slot, pre: false, block: true };
    return html;
  });
  section.html = md.parser(out).trim();
  return section;
}

/** Mermaid fences hidden inside blockquotes or lists (any depth). */
function nestedMermaid(t: Token): string[] {
  const found: string[] = [];
  const walk = (tokens: Token[]) => {
    for (const x of tokens) {
      if (x.type === "code" && (x as Tokens.Code).lang?.trim() === "mermaid") found.push((x as Tokens.Code).text);
      else visit(x);
    }
  };
  const visit = (x: Token) => {
    if (x.type === "blockquote") walk((x as Tokens.Blockquote).tokens);
    else if (x.type === "list") for (const i of (x as Tokens.List).items) walk(i.tokens);
  };
  visit(t);
  return found;
}

/** A Mermaid block or an escape-hatch SVG image alone in its paragraph (5.3). */
function toDiagram(
  t: Token,
  lessonsDir: string,
  err: (m: string) => void,
  warn: (m: string) => void,
  mermaidOut: string[],
): Diagram | null {
  if (t.type === "code" && t.lang?.trim() === "mermaid") {
    const code = (t as Tokens.Code).text;
    const alt = /^%%\s*alt:\s*(.*\S)\s*$/.exec(code.split("\n")[0].trim())?.[1] ?? null;
    if (!alt) warn("Mermaid block has no `%% alt: ...` first line");
    mermaidOut.push(code);
    return { type: "mermaid", code, alt };
  }
  if (t.type !== "paragraph") return null;
  const parts = (t as Tokens.Paragraph).tokens.filter((x) => !(x.type === "text" && x.raw.trim() === ""));
  const img = parts.length === 1 && parts[0].type === "image" ? (parts[0] as Tokens.Image) : null;
  if (!img || !/^\.\.\/diagrams\/[^/]+\.svg$/.test(img.href)) return null;
  const file = path.resolve(lessonsDir, img.href);
  if (!fs.existsSync(file)) {
    err(`Diagram file not found: ${img.href}`);
    return null;
  }
  if (!img.text.trim()) warn(`Diagram ${img.href} has no alt text`);
  const svg = fs
    .readFileSync(file, "utf8")
    .replace(/\r\n?/g, "\n")
    .replace(/^﻿/, "")
    .replace(/^\s*<\?xml[\s\S]*?\?>/, "")
    .replace(/^\s*<!DOCTYPE[^>]*>/i, "")
    .trim();
  return { type: "svg", svg, alt: img.text.trim() };
}

/** Typed readers for frontmatter fields. Each reports its own errors and returns undefined on failure. */
class Fields {
  private readonly fm: Record<string, unknown>;
  private readonly err: (m: string) => void;

  constructor(fm: Record<string, unknown>, err: (m: string) => void) {
    this.fm = fm;
    this.err = err;
  }

  private present(key: string): boolean {
    const v = this.fm[key];
    if (v === undefined || v === null) {
      this.err(`Missing required field \`${key}\``);
      return false;
    }
    return true;
  }

  string(key: string): string | undefined {
    if (!this.present(key)) return undefined;
    const v = this.fm[key];
    if (!isText(v)) {
      this.err(`\`${key}\` must be a non-empty string`);
      return undefined;
    }
    return v.trim();
  }

  int(key: string, min: number, max: number): number | undefined {
    if (!this.present(key)) return undefined;
    const v = this.fm[key];
    if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
      this.err(`\`${key}\` must be an integer ${max === Infinity ? `>= ${min}` : `from ${min} to ${max}`}`);
      return undefined;
    }
    return v;
  }

  links(key: string, required: boolean, checkUrl: (url: string) => string | null): LinkRef[] | undefined {
    const v = this.fm[key];
    if (v === undefined || v === null) {
      if (!required) return [];
      this.err(`Missing required field \`${key}\``);
      return undefined;
    }
    if (!Array.isArray(v) || (required && v.length === 0)) {
      this.err(`\`${key}\` must be a list of {label, url}${required ? " with at least 1 entry" : ""}`);
      return undefined;
    }
    const out: LinkRef[] = [];
    let ok = true;
    v.forEach((item, i) => {
      if (!isRecord(item) || !isText(item.label) || !isText(item.url)) {
        this.err(`\`${key}[${i}]\` must have a string \`label\` and \`url\``);
        ok = false;
        return;
      }
      const problem = checkUrl(item.url.trim());
      if (problem) {
        this.err(`\`${key}[${i}].url\` ${problem}`);
        ok = false;
        return;
      }
      out.push({ label: item.label.trim(), url: item.url.trim() });
    });
    return ok ? out : undefined;
  }

  recall(kind: LessonKind | undefined): RecallQuestion[] | undefined {
    const v = this.fm.recall;
    if (kind === "mock") {
      if (v === undefined || v === null || (Array.isArray(v) && v.length === 0)) return [];
      this.err("`recall` must be absent or empty on a mock Lesson");
      return undefined;
    }
    if (!this.present("recall")) return undefined;
    if (!Array.isArray(v)) {
      this.err("`recall` must be a list of {id, q, a}");
      return undefined;
    }
    if (v.length === 0) {
      this.err(`\`recall\` must not be empty on a ${kind ?? "concept or design"} Lesson`);
      return undefined;
    }
    const out: RecallQuestion[] = [];
    const ids = new Set<string>();
    let ok = true;
    v.forEach((item, i) => {
      if (!isRecord(item) || !isText(item.id) || !isText(item.q) || !isText(item.a)) {
        this.err(`\`recall[${i}]\` must have string \`id\`, \`q\` and \`a\``);
        ok = false;
        return;
      }
      const qid = item.id.trim();
      if (!ID_RE.test(qid)) {
        this.err(`Question id "${qid}" must match ${ID_RE}`);
        ok = false;
      } else if (ids.has(qid)) {
        this.err(`Duplicate question id "${qid}"`);
        ok = false;
      }
      ids.add(qid);
      out.push({ id: qid, q: inline(item.q), a: inline(item.a) });
    });
    return ok ? out : undefined;
  }

  interview(): Interview | undefined {
    if (!this.present("interview")) return undefined;
    const v = this.fm.interview;
    if (!isRecord(v) || !isText(v.prompt) || !Array.isArray(v.points) || !v.points.every(isText)) {
      this.err("`interview` must be {prompt: string, points: string[]}");
      return undefined;
    }
    return { prompt: inline(v.prompt), points: v.points.map(inline) };
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isText(v: unknown): v is string {
  return typeof v === "string" && v.trim() !== "";
}

function firstLine(e: unknown): string {
  return (e instanceof Error ? e.message : String(e)).split("\n")[0];
}

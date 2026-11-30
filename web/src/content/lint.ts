// Lesson linter (spec 5.4). Runs every rule in load.ts plus `mermaid.parse`
// on each diagram, using jsdom because Mermaid needs a DOM even to parse.
//
// CLI: `npm run lint:lessons` (also the first step of `npm run build`).
// Prints every diagnostic and "N of 31 Lessons written", then checks content/videos.json
// against the Roadmap (checkVideos); exits 1 on any error.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  checkLessons,
  checkVideos,
  readRoadmap,
  formatReport,
  loadLessons,
  type Diagnostic,
  type LoadResult,
  type MermaidBlock,
  type RoadmapEntry,
  type SourceFile,
} from "./load.ts";
import { unbundledFeature, withClassDefs, type DiagramTokens } from "./mermaid.ts";

type Mermaid = { parse(text: string): Promise<{ diagramType: string }> };
let mermaidPromise: Promise<Mermaid> | undefined;

/** Import Mermaid once, after giving it the DOM globals it expects. */
function loadMermaid(): Promise<Mermaid> {
  mermaidPromise ??= (async () => {
    const { JSDOM } = await import("jsdom");
    const { window } = new JSDOM("<!doctype html><html><body></body></html>", { pretendToBeVisual: true });
    const g = globalThis as Record<string, unknown>;
    g.window ??= window;
    for (const key of ["document", "DOMParser", "Element", "HTMLElement", "SVGElement", "Node", "MutationObserver"]) {
      if (!(key in g)) g[key] = (window as unknown as Record<string, unknown>)[key];
    }
    return (await import("mermaid")).default;
  })();
  return mermaidPromise;
}

// Same class defs the app appends (spec 10.5), so a typo in a classDef-related line fails here, not in the browser.
// Colours only need to be valid; the light tokens (spec 10.1) are used.
const LINT_TOKENS: DiagramTokens = {
  ground: "#ffffff",
  surface: "#f4f3f1",
  text: "#1f201d",
  accent: "#1b6e66",
  danger: "#c4242a",
  onInk: "#ffffff",
  dark: false,
};

/** Run `mermaid.parse` on each block. Skips loading Mermaid when there are none. */
export async function checkMermaid(blocks: readonly MermaidBlock[]): Promise<Diagnostic[]> {
  if (blocks.length === 0) return [];
  const mermaid = await loadMermaid();
  const out: Diagnostic[] = [];
  for (const b of blocks) {
    try {
      const { diagramType } = await mermaid.parse(withClassDefs(b.code, LINT_TOKENS));
      const feature = unbundledFeature(b.code, diagramType);
      if (feature) out.push({ file: b.file, level: "error", message: `Mermaid block uses ${feature}, which the app does not bundle. Use a flowchart/sequence/class/state diagram, or the SVG escape hatch (5.3)` });
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).trim().replace(/\n/g, "\n    ");
      out.push({ file: b.file, level: "error", message: `Mermaid block does not parse:\n    ${msg}` });
    }
  }
  return out;
}

async function withMermaid(r: LoadResult): Promise<LoadResult> {
  const extra = await checkMermaid(r.mermaid);
  if (extra.length === 0) return r;
  const bad = new Set(extra.map((d) => d.file));
  return {
    ...r,
    // An error-free Lesson's file name is always NN-id.md.
    lessons: r.lessons.filter((l) => !bad.has(`${String(l.order).padStart(2, "0")}-${l.id}.md`)),
    diagnostics: [...r.diagnostics, ...extra],
  };
}

/** Lint `content/` (roadmap.json + lessons/*.md). */
export function lintLessons(contentDir: string): Promise<LoadResult> {
  return withMermaid(loadLessons(contentDir));
}

/** Lint in-memory sources; used by the fixture tests. */
export function lintSources(
  files: readonly SourceFile[],
  ctx: { roadmap: readonly RoadmapEntry[]; lessonsDir: string },
): Promise<LoadResult> {
  return withMermaid(checkLessons(files, ctx));
}

async function main(): Promise<void> {
  const contentDir = fileURLToPath(new URL("../../../content/", import.meta.url));
  const r = await lintLessons(contentDir);
  console.log(formatReport(r));
  if (r.diagnostics.some((d) => d.level === "error")) process.exitCode = 1;

  const videos = checkVideos(
    JSON.parse(fs.readFileSync(path.join(contentDir, "videos.json"), "utf8")),
    readRoadmap(path.join(contentDir, "roadmap.json")),
  );
  for (const e of videos) console.log(`content/videos.json  error  ${e}`);
  if (videos.length > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}

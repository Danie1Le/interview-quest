// Lesson linter (spec 5.4). Runs every rule in load.ts plus `mermaid.parse`
// on each diagram, using jsdom because Mermaid needs a DOM even to parse.
//
// CLI: `npm run lint:lessons` (also the first step of `npm run build`).
// Prints every diagnostic and "N of 31 Lessons written"; exits 1 on any error.

import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  checkLessons,
  formatReport,
  loadLessons,
  type Diagnostic,
  type LoadResult,
  type MermaidBlock,
  type RoadmapEntry,
  type SourceFile,
} from "./load.ts";

type Mermaid = { parse(text: string): Promise<unknown> };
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

// Same class names as spec 10.5, so a typo in a classDef-related line fails here, not in the browser.
const CLASS_DEFS = [
  "classDef main fill:#0f766e,stroke:#0f766e,color:#ffffff",
  "classDef fail fill:#ffffff,stroke:#b91c1c,color:#b91c1c,stroke-dasharray:4 3",
  "classDef mainEdge stroke:#0f766e,stroke-width:2px,fill:none",
  "classDef failEdge stroke:#b91c1c,stroke-dasharray:4 4,fill:none",
].join("\n");

function withClassDefs(code: string): string {
  const first = code.split("\n").find((l) => l.trim() !== "" && !l.trim().startsWith("%%"));
  return first && /^(flowchart|graph)\b/.test(first.trim()) ? `${code}\n${CLASS_DEFS}` : code;
}

/** Run `mermaid.parse` on each block. Skips loading Mermaid when there are none. */
export async function checkMermaid(blocks: readonly MermaidBlock[]): Promise<Diagnostic[]> {
  if (blocks.length === 0) return [];
  const mermaid = await loadMermaid();
  const out: Diagnostic[] = [];
  for (const b of blocks) {
    try {
      await mermaid.parse(withClassDefs(b.code));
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
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}

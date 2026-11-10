import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { mermaidConfig, withClassDefs, type DiagramTokens } from "../content/mermaid";

// Client-side Mermaid render with the spec 10.5 theme. Mermaid is imported
// dynamically: vite-plugin-singlefile still inlines it into dist/index.html,
// so it works offline from file://, but it is only evaluated on first use.

/** Read the colour tokens (spec 10.1) from the CSS variables on :root, as they are now. */
function readTokens(): DiagramTokens {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string) => s.getPropertyValue(`--${name}`).trim();
  return {
    ground: v("ground"),
    surface: v("surface"),
    text: v("text"),
    accent: v("accent"),
    danger: v("danger"),
    onInk: v("on-ink"),
    dark: window.matchMedia("(prefers-color-scheme: dark)").matches,
  };
}

// `mermaid.initialize` is global, so renders run one at a time, each with fresh tokens.
let queue: Promise<unknown> = Promise.resolve();
let renderSeq = 0;

function renderSvg(code: string): Promise<string> {
  const job = queue.then(async () => {
    const { default: mermaid } = await import("mermaid");
    await document.fonts?.ready; // Mermaid measures labels; measure with Public Sans loaded.
    const tokens = readTokens();
    mermaid.initialize(mermaidConfig(tokens));
    const { svg } = await mermaid.render(`mermaid-${++renderSeq}`, withClassDefs(code, tokens));
    return svg;
  });
  queue = job.catch(() => undefined);
  return job;
}

const DARK = "(prefers-color-scheme: dark)";

function subscribeScheme(onChange: () => void): () => void {
  const mq = window.matchMedia(DARK);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** True while the OS colour scheme is dark; the CSS tokens switch on the same query. */
function useDarkScheme(): boolean {
  return useSyncExternalStore(subscribeScheme, () => window.matchMedia(DARK).matches);
}

type View = { kind: "loading" } | { kind: "svg"; svg: string } | { kind: "error" };

/**
 * A Mermaid diagram. `alt` (the block's `%% alt:` line) becomes the SVG's
 * aria-label, and is shown in a muted panel if the diagram fails to render.
 */
export function MermaidDiagram({ code, alt }: { code: string; alt: string | null }) {
  const dark = useDarkScheme();
  const [view, setView] = useState<View>({ kind: "loading" });
  const box = useRef<HTMLDivElement>(null);

  // Re-render when the code or the colour scheme changes. The old SVG stays until the new one is ready.
  useEffect(() => {
    let live = true;
    renderSvg(code).then(
      (svg) => live && setView({ kind: "svg", svg }),
      (e: unknown) => {
        console.warn("Mermaid diagram failed to render:", e);
        if (live) setView({ kind: "error" });
      },
    );
    return () => {
      live = false;
    };
  }, [code, dark]);

  useLayoutEffect(() => {
    const svg = box.current?.querySelector("svg");
    if (!svg) return;
    // Floor the width so a wide diagram scrolls in its wrapper instead of shrinking to unreadable labels.
    const w = svg.viewBox.baseVal?.width;
    if (w) svg.style.minWidth = `${Math.round(w * 0.75)}px`;
    if (!alt) return; // no alt: the linter already warned (5.4)
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", alt);
  }, [view, alt]);

  if (view.kind === "error") {
    return (
      <p className="my-6 rounded-card bg-surface px-5 py-4 text-muted">
        {alt ?? "This diagram could not be shown."}
      </p>
    );
  }
  return (
    <div
      ref={box}
      tabIndex={0}
      role="group"
      aria-label={alt ?? "Diagram"}
      className="my-6 flex overflow-x-auto [justify-content:safe_center]"
      aria-busy={view.kind === "loading"}
      dangerouslySetInnerHTML={{ __html: view.kind === "svg" ? view.svg : "" }}
    />
  );
}

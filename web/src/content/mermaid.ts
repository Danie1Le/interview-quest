// Mermaid theme and class defs (spec 10.5), shared by the linter and the app.
// Runtime-safe like types.ts: pure string building, no Mermaid import.

import type { MermaidConfig } from "mermaid";

/** The colour tokens (spec 10.1) a diagram uses, as CSS colour strings. */
export interface DiagramTokens {
  ground: string;
  surface: string;
  text: string;
  accent: string;
  danger: string;
  onInk: string;
  /** True for the dark scheme; Mermaid derives unset colours differently when dark. */
  dark: boolean;
}

/** Spec 10.5 `mermaid.initialize` options for the given tokens. */
export function mermaidConfig(t: DiagramTokens): MermaidConfig {
  return {
    startOnLoad: false,
    securityLevel: "strict",
    // Throw instead of drawing Mermaid's error graphic; the component shows the alt text.
    suppressErrorRendering: true,
    // Mermaid 12 defaults to the ELK layout, which the app does not bundle
    // (src/mermaid-unbundled.ts), and to the "neo" look, which adds gradients
    // and drop shadows (spec 10.1: none anywhere). Top-level keys win over
    // Mermaid's per-diagram defaults; state diagrams keep their own layout key.
    layout: "dagre",
    look: "classic",
    state: { layout: "dagre" },
    theme: "base",
    themeVariables: {
      fontFamily: "Public Sans, system-ui, sans-serif",
      fontSize: "14px",
      background: t.ground,
      primaryColor: t.ground,
      primaryBorderColor: t.text,
      primaryTextColor: t.text,
      secondaryColor: t.surface,
      tertiaryColor: t.surface,
      lineColor: t.text,
      edgeLabelBackground: t.ground,
      darkMode: t.dark,
      // Sequence-diagram colours Mermaid would otherwise derive (notes default to #fff5ad yellow).
      noteBkgColor: t.surface,
      noteTextColor: t.text,
      noteBorderColor: t.text,
      actorBkg: t.surface,
      actorBorder: t.text,
      actorTextColor: t.text,
      actorLineColor: t.text,
      signalColor: t.text,
      signalTextColor: t.text,
      labelBoxBkgColor: t.surface,
      labelBoxBorderColor: t.text,
      labelTextColor: t.text,
      loopTextColor: t.text,
      activationBkgColor: t.surface,
      activationBorderColor: t.text,
    },
  };
}

/** The four `classDef` lines appended to every flowchart (spec 10.5). */
export function classDefs(t: DiagramTokens): string {
  return [
    `classDef main fill:${t.accent},stroke:${t.accent},color:${t.onInk}`,
    `classDef fail fill:${t.ground},stroke:${t.danger},color:${t.danger},stroke-dasharray:4 3`,
    `classDef mainEdge stroke:${t.accent},stroke-width:2px,fill:none`,
    `classDef failEdge stroke:${t.danger},stroke-dasharray:4 4,fill:none`,
  ].join("\n");
}

/** True when the first non-comment line starts a flowchart (`flowchart` or `graph`). */
export function isFlowchart(code: string): boolean {
  const first = code.split("\n").find((l) => l.trim() !== "" && !l.trim().startsWith("%%"));
  return first !== undefined && /^(flowchart|graph)\b/.test(first.trim());
}

/** ELK config forms only (`layout: elk`, `renderer: elk`, `flowchart-elk`), so a label like `A[Elk cache]` passes. */
const ELK_CONFIG = /(?:\blayout|\brenderer)\s*:\s*["']?elk\b|\bflowchart-elk\b/i;

/**
 * Mermaid features whose libraries the app build stubs out to keep the bundle
 * small (vite.config.ts, src/mermaid-unbundled.ts). Returns what the block
 * uses, or null. The linter fails on these, since they never render.
 */
export function unbundledFeature(code: string, diagramType: string): string | null {
  if (diagramType === "mindmap" || diagramType.startsWith("architecture")) return `a ${diagramType} diagram (cytoscape)`;
  if (ELK_CONFIG.test(code)) return "the ELK layout (elkjs)";
  if (/\$\$/.test(code)) return "$$ math (KaTeX)";
  return null;
}

/** Append the class defs to a flowchart; other diagram types are returned unchanged. */
export function withClassDefs(code: string, t: DiagramTokens): string {
  return isFlowchart(code) ? `${code}\n${classDefs(t)}` : code;
}

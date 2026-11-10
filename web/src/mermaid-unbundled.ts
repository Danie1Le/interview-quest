// Stand-in for libraries Mermaid loads only for features the Lessons do not use:
// elkjs (ELK layout, ~1.5 MB; Mermaid 12's default, so `mermaidConfig` picks
// dagre), cytoscape + plugins (mindmap and architecture diagrams, ~0.5 MB) and
// katex ($$ math, ~0.25 MB). vite.config.ts aliases them here; the linter fails
// a Lesson that needs one (see `unbundledFeature` in content/mermaid.ts).
// Any use throws, so MermaidDiagram shows the alt text instead.

function notBundled(): never {
  throw new Error("This Mermaid feature is not bundled in the app");
}
// Mermaid's architecture chunk calls `cytoscape.use(plugin)` as soon as it loads.
notBundled.use = () => {};

export default notBundled;

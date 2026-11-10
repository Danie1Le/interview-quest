import { describe, expect, it } from "vitest";
import { classDefs, isFlowchart, mermaidConfig, unbundledFeature, withClassDefs, type DiagramTokens } from "../src/content/mermaid";

const t: DiagramTokens = {
  ground: "#161615",
  surface: "#21211f",
  text: "#ecebe7",
  accent: "#5fb3a8",
  danger: "#f0706b",
  onInk: "#161615",
  dark: true,
};

describe("mermaid theme (spec 10.5)", () => {
  it("maps tokens into the base theme with strict security", () => {
    const c = mermaidConfig(t);
    expect(c).toMatchObject({ startOnLoad: false, securityLevel: "strict", theme: "base", layout: "dagre", look: "classic" });
    expect(c.themeVariables).toEqual({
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
      darkMode: true,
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
    });
    expect(mermaidConfig({ ...t, dark: false }).themeVariables).toMatchObject({ darkMode: false });
  });

  it("builds the four class defs from the tokens", () => {
    expect(classDefs(t).split("\n")).toEqual([
      "classDef main fill:#5fb3a8,stroke:#5fb3a8,color:#161615",
      "classDef fail fill:#161615,stroke:#f0706b,color:#f0706b,stroke-dasharray:4 3",
      "classDef mainEdge stroke:#5fb3a8,stroke-width:2px,fill:none",
      "classDef failEdge stroke:#f0706b,stroke-dasharray:4 4,fill:none",
    ]);
  });

  it("appends class defs to flowcharts only, skipping the alt comment", () => {
    const flow = "%% alt: A to B.\nflowchart LR\n  A --> B";
    expect(isFlowchart(flow)).toBe(true);
    expect(isFlowchart("\ngraph TD\n A-->B")).toBe(true);
    expect(isFlowchart("%% alt: x\nsequenceDiagram\n A->>B: hi")).toBe(false);
    expect(isFlowchart("%% alt: only a comment")).toBe(false);
    expect(withClassDefs(flow, t)).toBe(`${flow}\n${classDefs(t)}`);
    const seq = "sequenceDiagram\n A->>B: hi";
    expect(withClassDefs(seq, t)).toBe(seq);
  });

  it("flags features whose libraries the app build stubs out", () => {
    expect(unbundledFeature("flowchart LR\n A --> B", "flowchart-v2")).toBeNull();
    expect(unbundledFeature("sequenceDiagram\n A->>B: hi", "sequence")).toBeNull();
    expect(unbundledFeature("mindmap\n root", "mindmap")).toMatch(/cytoscape/);
    expect(unbundledFeature("architecture-beta\n service a(server)[A]", "architecture")).toMatch(/cytoscape/);
    expect(unbundledFeature("---\nconfig:\n  layout: elk\n---\nflowchart LR\n A --> B", "flowchart-v2")).toMatch(/elkjs/);
    expect(unbundledFeature('flowchart LR\n A["$$x^2$$"] --> B', "flowchart-v2")).toMatch(/KaTeX/);
  });
});

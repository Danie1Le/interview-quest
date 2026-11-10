import { splitDiagrams, type BodySection, type Diagram, type Html } from "../../content/types";
import { MermaidDiagram } from "../MermaidDiagram";
import { prose } from "./ui";

// Lesson HTML is rendered from repo-authored Markdown by the build-time loader
// (content/load.ts), so it is trusted (types.ts `Html`) and inserted as is.
// It is never built from user input or storage.

/** Inline HTML from frontmatter: a recall question or answer, an interview prompt or point. */
export function InlineHtml({ html, className }: { html: Html; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** A body section's HTML, with each `<!--diagram:N-->` slot replaced by its diagram. */
export function BodyHtml({ section }: { section: Pick<BodySection, "html" | "diagrams"> }) {
  return (
    <>
      {splitDiagrams(section.html).map((part, i) => {
        if (typeof part === "string") {
          return <div key={i} className={prose} dangerouslySetInnerHTML={{ __html: part }} />;
        }
        const d = section.diagrams[part];
        return d ? <DiagramView key={i} diagram={d} /> : null;
      })}
    </>
  );
}

function DiagramView({ diagram }: { diagram: Diagram }) {
  if (diagram.type === "mermaid") return <MermaidDiagram code={diagram.code} alt={diagram.alt} />;
  // Escape hatch (5.3): hand-drawn SVG inlined at build time, coloured with currentColor and the tokens.
  return (
    <div
      role="img"
      aria-label={diagram.alt}
      tabIndex={0}
      className="my-6 flex overflow-x-auto [justify-content:safe_center] text-text [&_svg]:h-auto [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: diagram.svg }}
    />
  );
}

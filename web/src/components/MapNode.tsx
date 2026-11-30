// World map node (Roadmap, spec 4.4 + #57), for a Step or a Lesson: circle for a plain one, diamond for a
// mini-boss, crown tile for the final boss. Done = ink fill, next = accent ring, the rest = control-border outline.
import type { MapNode } from "../logic/game";
import { CheckIcon, CrownIcon } from "./icons";

/** What a node needs: a Lesson node (`MapNode`) or a Step node (`StepNode`) fits. */
type Node = Pick<MapNode, "order" | "title" | "boss" | "status" | "here">;

/** Name: "Lesson 23: Pastebin, mini-boss, next". State lives in the name so it is announced when tabbing. */
export function nodeLabel(n: Node, noun: "Lesson" | "Step"): string {
  const parts = [`${noun} ${n.order}: ${n.title}`];
  if (n.boss) parts.push(n.boss === "final" ? "final boss" : "mini-boss");
  if (n.status === "done") parts.push("done");
  else if (n.status === "resume") parts.push(n.here ? "next, resume" : "resume");
  else if (n.here) parts.push("next");
  else if (n.status === "unwritten") parts.push("not written yet");
  return parts.join(", ");
}

function tone(n: Node): string {
  if (n.status === "done") return "border-transparent bg-text text-on-ink";
  if (n.here) return "iq-pulse border-accent bg-ground text-text";
  if (n.status === "unwritten") return "border-border bg-ground text-muted";
  return "border-control-border bg-ground text-text";
}

/** "You are here" above the next Lesson; pinned to the row's edge for the first and last node so it never overflows. */
function HereTag({ edge }: { edge: "start" | "end" | null }) {
  const pos = edge === "start" ? "left-0" : edge === "end" ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <span
      aria-hidden="true"
      className={`absolute -top-7 ${pos} rounded-full bg-text px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-on-ink`}
    >
      You are here
    </span>
  );
}

/** `href` null: not a link (an unwritten Lesson, or a Step, whose row below holds its links). */
export function MapNode({
  n,
  noun,
  href,
  edge,
}: {
  n: Node;
  noun: "Lesson" | "Step";
  href: string | null;
  edge: "start" | "end" | null;
}) {
  const label = nodeLabel(n, noun);
  const t = tone(n);
  let shape;
  if (n.boss === "final") {
    shape = (
      <span className={`inline-flex size-14 items-center justify-center rounded-card border-2 min-[480px]:size-16 ${t}`}>
        <CrownIcon className="size-7" />
      </span>
    );
  } else if (n.boss === "mini") {
    shape = (
      <span className="relative inline-flex size-11 items-center justify-center min-[480px]:size-[52px]">
        <span className={`absolute inset-[6px] rotate-45 rounded-[6px] border-2 ${t}`} />
        <span className={`relative text-[13px] font-semibold tabular-nums ${n.status === "done" ? "text-on-ink" : ""}`}>
          {n.order}
        </span>
      </span>
    );
  } else {
    shape = (
      <span className={`inline-flex size-9 items-center justify-center rounded-full border-2 text-[13px] font-semibold tabular-nums min-[480px]:size-10 ${t}`}>
        {n.status === "done" ? <CheckIcon className="size-4" /> : n.order}
      </span>
    );
  }

  const inner = (
    <>
      {shape}
      {n.here && <HereTag edge={edge} />}
      {n.boss === "final" && (
        <span aria-hidden="true" className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[12px] whitespace-nowrap text-muted">
          Final boss
        </span>
      )}
    </>
  );

  if (href === null) {
    return (
      <span role="img" aria-label={label} title={label} className="relative inline-flex shrink-0">
        {inner}
      </span>
    );
  }
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      className="relative inline-flex shrink-0 rounded-card no-underline"
    >
      {inner}
    </a>
  );
}

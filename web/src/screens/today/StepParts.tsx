// Pieces of a Video plan Step shared by the Step quest on Today and the Roadmap timeline.
import type { Step } from "../../content/videos";
import { hasBoard, type StepKind } from "../../content/types";
import { ROADMAP } from "../../content/roadmap";
import { href } from "../../router";
import { DiamondIcon, PlayIcon } from "../../components/icons";
import { link, pill } from "../../components/ui";

const KIND_LABEL: Record<StepKind, string> = {
  watch: "Watch",
  "your-turn": "Your turn",
  redo: "Redo",
  review: "Review",
};

/**
 * Kind tag: "Watch", "Your turn", "Redo" or "Review", with a play icon for a video Step and a diamond
 * (the Roadmap's mini-boss shape) for a Board Step.
 */
export function KindTag({ step }: { step: Step }) {
  const Icon = hasBoard(step.kind) ? DiamondIcon : PlayIcon;
  return (
    <span className={`${pill} inline-flex items-center gap-1.5`}>
      <Icon className="size-3" />
      {KIND_LABEL[step.kind]}
    </span>
  );
}

const lessonTitle = (id: string) => ROADMAP.lessons.find((l) => l.id === id)?.title ?? id;

/** The Step's videos and articles (new tab, or just `links` when given), then its related Lessons as optional "Read: <title>" links. */
export function StepLinks({ step, links = step.links }: { step: Step; links?: Step["links"] }) {
  if (links.length === 0 && step.lessons.length === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[14px]">
      {links.map((l, i) => (
        <li key={i}>
          <a href={l.url} target="_blank" rel="noopener noreferrer" className={link}>
            {l.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      ))}
      {step.lessons.map((id) => (
        <li key={id} className="text-[13px] text-muted">
          Read:{" "}
          <a href={href({ name: "lesson", id })} className="rounded-sm text-muted underline underline-offset-2">
            {lessonTitle(id)}
          </a>
        </li>
      ))}
    </ul>
  );
}

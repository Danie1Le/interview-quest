// Runtime Video plan: the Steps from content/videos.json, in order.
// JSON import, like roadmap.ts; the shape is checked at build time by `checkVideos` (load.ts).
import data from "../../../content/videos.json";
import { hasBoard, type LinkRef, type StepKind } from "./types";

export interface Step {
  id: string;
  kind: StepKind;
  title: string;
  /** Empty for Board Steps (`your-turn`, `redo`). */
  links: LinkRef[];
  /** Related Lesson ids: optional reading. */
  lessons: string[];
  /** An extra Step after the main plan: the harder designs. Pace and the all-done states skip it; the final boss is the last main Step. */
  extra?: boolean;
}

export const STEPS: readonly Step[] = data.steps as Step[];

export const STEP_IDS: ReadonlySet<string> = new Set(STEPS.map((s) => s.id));

/** Ids of the Steps that have a Board: the only Step ids `#/whiteboard/<id>` opens. */
export const BOARD_STEP_IDS: ReadonlySet<string> = new Set(STEPS.filter((s) => hasBoard(s.kind)).map((s) => s.id));

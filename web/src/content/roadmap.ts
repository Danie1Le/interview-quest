// Runtime Roadmap (spec 6): the Stages and Lessons from content/roadmap.json.
// JSON import, so Vite inlines it into the single-file build and Vitest reads it natively.
import data from "../../../content/roadmap.json";

export interface RoadmapLesson {
  id: string;
  title: string;
  /** 1-based position across all Stages. */
  order: number;
  /** Stage number. */
  stage: number;
}

export interface RoadmapStage {
  n: number;
  title: string;
  short: string;
  lessons: RoadmapLesson[];
}

let order = 0;
const stages: RoadmapStage[] = data.stages.map((s) => ({
  n: s.n,
  title: s.title,
  short: s.short,
  lessons: s.lessons.map((l) => ({ id: l.id, title: l.title, order: ++order, stage: s.n })),
}));

export const ROADMAP: { stages: RoadmapStage[]; lessons: RoadmapLesson[] } = {
  stages,
  lessons: stages.flatMap((s) => s.lessons),
};

export const ROADMAP_IDS: ReadonlySet<string> = new Set(ROADMAP.lessons.map((l) => l.id));

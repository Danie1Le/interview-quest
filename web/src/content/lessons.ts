// The app's view of the written Lessons, compiled in at build time by
// plugin.ts. Empty until content tickets add files to content/lessons/.

import data from "virtual:lessons";
import type { Lesson } from "./types.ts";

export type * from "./types.ts";
export { splitDiagrams } from "./types.ts";

/** Written Lessons, sorted by roadmap order. */
export const lessons: readonly Lesson[] = data;

const byId = new Map(lessons.map((l) => [l.id, l]));

/** The Lesson with this id, or undefined when its file is not written yet. */
export function lessonById(id: string): Lesson | undefined {
  return byId.get(id);
}

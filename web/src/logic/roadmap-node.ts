import type { RoadmapLesson } from "../content/roadmap";
import { lessonById } from "../content/lessons";
import { isDone } from "./lesson";
import type { StateV2 } from "./state";

export type NodeStatus = "done" | "next" | "resume" | "todo" | "unwritten";

/** Roadmap node state (spec 4.4). `nextId` is the next written Lesson's id, or null. */
export function nodeStatus(state: StateV2, lesson: RoadmapLesson, nextId: string | null): NodeStatus {
  if (!lessonById(lesson.id)) return "unwritten";
  if (isDone(state, lesson.id)) return "done";
  const p = state.lessons[lesson.id];
  const inProgress = p !== undefined && (p.at !== undefined || Object.keys(p.marks ?? {}).length > 0);
  if (inProgress) return "resume";
  return lesson.id === nextId ? "next" : "todo";
}

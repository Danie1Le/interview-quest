import { describe, expect, it } from "vitest";
import { nodeStatus } from "../src/logic/roadmap-node";
import { ROADMAP, type RoadmapLesson } from "../src/content/roadmap";
import { lessons } from "../src/content/lessons";
import { state } from "./session";

const L = (id: string) => ROADMAP.lessons.find((l) => l.id === id)!;
const first = lessons[0].id;
const second = lessons[1].id;
const unwritten: RoadmapLesson = { id: "not-written-zz", title: "x", order: 99, stage: 8 };

describe("nodeStatus (spec 4.4)", () => {
  it("next for the next Lesson", () => {
    expect(nodeStatus(state(), L(first), first)).toBe("next");
  });
  it("todo for a later Lesson", () => {
    expect(nodeStatus(state(), L(second), first)).toBe("todo");
  });
  it("todo when nextId is null", () => {
    expect(nodeStatus(state(), L(first), null)).toBe("todo");
  });
  it("done", () => {
    expect(nodeStatus(state({ lessons: { [first]: { done: "2026-11-01" } } }), L(first), second)).toBe("done");
  });
  it("done beats at and marks", () => {
    const s = state({ lessons: { [first]: { done: "2026-11-01", at: "idea", marks: { x: "got" } } } });
    expect(nodeStatus(s, L(first), first)).toBe("done");
  });
  it("resume from at", () => {
    expect(nodeStatus(state({ lessons: { [first]: { at: "idea" } } }), L(first), first)).toBe("resume");
  });
  it("resume from marks", () => {
    expect(nodeStatus(state({ lessons: { [first]: { marks: { x: "got" } } } }), L(first), first)).toBe("resume");
  });
  it("empty marks is not resume", () => {
    expect(nodeStatus(state({ lessons: { [first]: { marks: {} } } }), L(first), first)).toBe("next");
  });
  it("resume when not the next Lesson", () => {
    expect(nodeStatus(state({ lessons: { [second]: { at: "idea" } } }), L(second), first)).toBe("resume");
  });
  it("unwritten", () => {
    expect(nodeStatus(state(), unwritten, first)).toBe("unwritten");
  });
});

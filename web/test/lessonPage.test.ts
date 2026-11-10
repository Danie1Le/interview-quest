import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkLessons, readRoadmap } from "../src/content/load";
import { finishLesson } from "../src/logic/lesson";
import {
  advanceAt,
  currentSection,
  finishHint,
  lessonSections,
  setMark,
  tracksPosition,
  type SectionRef,
} from "../src/logic/lessonPage";
import { LOAD_BALANCERS, done, lessons, state } from "./session";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(here, "fixtures/lessons");
const roadmap = readRoadmap(path.resolve(here, "../../content/roadmap.json"));

/** A fixture parsed by the real loader, saved under the filename its roadmap entry wants. */
function fixtureLesson(fixture: string, as: string) {
  const text = fs.readFileSync(path.join(fixturesDir, fixture), "utf8").replace(/\r\n?/g, "\n");
  const r = checkLessons([{ name: as, text }], { roadmap, lessonsDir: fixturesDir });
  expect(r.diagnostics.filter((d) => d.level === "error")).toEqual([]);
  return r.lessons[0];
}

const keys = (s: SectionRef[]) => s.map((x) => x.key);

describe("lessonSections (spec 4.2 item 4)", () => {
  it("concept: Idea, Picture it, Trade-offs, Recall check, Say it", () => {
    const s = lessonSections(fixtureLesson("valid-concept.md", "08-load-balancers.md"));
    expect(keys(s)).toEqual(["idea", "picture", "tradeoffs", "recall", "say"]);
    expect(s.map((x) => x.title)).toEqual(["Idea", "Picture it", "Trade-offs", "Recall check", "Say it in an interview"]);
  });

  it("design: The problem, Estimates, Picture it, Trade-offs, Recall check, Say it", () => {
    const s = lessonSections(fixtureLesson("valid-design.md", "23-pastebin-url-shortener.md"));
    expect(keys(s)).toEqual(["problem", "estimates", "picture", "tradeoffs", "recall", "say"]);
  });

  it("mock: Prompt, Checklist, Model answer", () => {
    const s = lessonSections(fixtureLesson("valid-mock.md", "31-mock-interview.md"));
    expect(s).toEqual([
      { key: "prompt", title: "Prompt" },
      { key: "checklist", title: "Checklist" },
      { key: "answer", title: "Model answer" },
    ]);
  });
});

describe("currentSection (40% rule)", () => {
  it("is the last heading above 40% of the viewport", () => {
    expect(currentSection([100, 300, 500, 900], 1000, false)).toBe(1);
    expect(currentSection([-800, -200, 399, 401], 1000, false)).toBe(2);
  });
  it("is the first section at the top of the page, before any heading passes 40%", () => {
    expect(currentSection([500, 900], 1000, false)).toBe(0);
  });
  it("is the last section at the bottom of the page", () => {
    expect(currentSection([-900, -300, 700], 1000, true)).toBe(2);
  });
});

const SECTIONS: SectionRef[] = [
  { key: "idea", title: "Idea" },
  { key: "picture", title: "Picture it" },
  { key: "tradeoffs", title: "Trade-offs" },
  { key: "recall", title: "Recall check" },
  { key: "say", title: "Say it in an interview" },
];

describe("advanceAt (reading position)", () => {
  it("saves a section further than the stored one", () => {
    const s = advanceAt(state(), "load-balancers", SECTIONS, "tradeoffs");
    expect(s.lessons["load-balancers"]).toEqual({ at: "tradeoffs" });
  });

  it("never moves back, and keeps marks", () => {
    const s = state({ lessons: { "load-balancers": { at: "recall", marks: { "two-jobs": "got" } } } });
    expect(advanceAt(s, "load-balancers", SECTIONS, "picture")).toBe(s);
    expect(advanceAt(s, "load-balancers", SECTIONS, "recall")).toBe(s);
    expect(advanceAt(s, "load-balancers", SECTIONS, "say").lessons["load-balancers"]).toEqual({
      at: "say",
      marks: { "two-jobs": "got" },
    });
  });

  it("does not write the first section: just opening a Lesson saves nothing", () => {
    const s = state();
    expect(advanceAt(s, "load-balancers", SECTIONS, "idea")).toBe(s);
  });

  it("writes nothing for a done Lesson", () => {
    const s = state({ lessons: done(["load-balancers", "2026-11-18"]) });
    expect(advanceAt(s, "load-balancers", SECTIONS, "say")).toBe(s);
  });
});

describe("tracksPosition", () => {
  const written = lessons(3); // l1, l2, l3
  it("saves position for the next Lesson", () => {
    expect(tracksPosition(state(), written[0], written)).toBe(true);
  });
  it("not for a Lesson ahead of the next one until it has progress", () => {
    expect(tracksPosition(state(), written[2], written)).toBe(false);
    const marked = state({ lessons: { l3: { marks: { q1: "got" } } } });
    expect(tracksPosition(marked, written[2], written)).toBe(true);
  });
  it("not for a done Lesson (re-read)", () => {
    expect(tracksPosition(state({ lessons: done(["l1", "2026-11-18"]) }), written[0], written)).toBe(false);
  });
});

describe("setMark (marks saved as they happen)", () => {
  it("adds, changes and clears marks, keeping `at`", () => {
    let s = state({ lessons: { "load-balancers": { at: "recall" } } });
    s = setMark(s, "load-balancers", "two-jobs", "got");
    s = setMark(s, "load-balancers", "l4-vs-l7", "got");
    s = setMark(s, "load-balancers", "l4-vs-l7", "missed");
    expect(s.lessons["load-balancers"]).toEqual({ at: "recall", marks: { "two-jobs": "got", "l4-vs-l7": "missed" } });
    s = setMark(s, "load-balancers", "two-jobs", null);
    expect(s.lessons["load-balancers"]).toEqual({ at: "recall", marks: { "l4-vs-l7": "missed" } });
  });

  it("removes the entry when Change clears the only progress (opening ahead changes nothing)", () => {
    const s0 = state();
    const s1 = setMark(s0, "load-balancers", "two-jobs", "got");
    expect(setMark(s1, "load-balancers", "two-jobs", null).lessons).toEqual({});
  });

  it("drops `at` too when the last mark of a Lesson that is not next is cleared", () => {
    const s = state({ lessons: { "load-balancers": { at: "say", marks: { "two-jobs": "missed" } } } });
    expect(setMark(s, "load-balancers", "two-jobs", null, false).lessons).toEqual({});
    expect(setMark(s, "load-balancers", "two-jobs", null, true).lessons).toEqual({ "load-balancers": { at: "say" } });
  });

  it("returns the same state when nothing changes", () => {
    const s = state({ lessons: { "load-balancers": { marks: { "two-jobs": "got" } } } });
    expect(setMark(s, "load-balancers", "two-jobs", "got")).toBe(s);
    expect(setMark(s, "load-balancers", "lb-spof", null)).toBe(s);
  });

  it("writes nothing for a done Lesson: re-reading is practice", () => {
    const s = state({ lessons: done(["load-balancers", "2026-11-18"]) });
    expect(setMark(s, "load-balancers", "two-jobs", "missed")).toBe(s);
  });

  it("marks then Finish give the 6.1 worked example", () => {
    let s = state();
    s = advanceAt(s, "load-balancers", SECTIONS, "recall");
    for (const [q, m] of [["two-jobs", "got"], ["l4-vs-l7", "missed"], ["lb-spof", "got"], ["algorithms", "missed"]] as const) {
      s = setMark(s, "load-balancers", q, m);
    }
    const out = finishLesson(s, LOAD_BALANCERS, "2026-11-18")!;
    expect(out.lessons["load-balancers"]).toEqual({ done: "2026-11-18" });
    expect(Object.keys(out.recall)).toEqual(["load-balancers#l4-vs-l7", "load-balancers#algorithms"]);
  });
});

describe("finishHint", () => {
  it("names the total and how many are left", () => {
    expect(finishHint(4, 2)).toBe("Mark all 4 questions to finish (2 left)");
    expect(finishHint(1, 1)).toBe("Mark all 1 question to finish (1 left)");
  });
});

import { describe, expect, it } from "vitest";
import { lessonsLeft, paceLine, studyDaysLeft, TOTAL_LESSONS } from "../src/logic/pace";
import type { StateV2 } from "../src/logic/state";
import { ROADMAP, ROADMAP_IDS } from "../src/content/roadmap";
import { state } from "./session";

/** `n` Lessons done; the last one on `today` when `doneToday`, the rest on 2026-11-01. */
function withDone(n: number, today: string, doneToday: boolean): StateV2 {
  const lessons: StateV2["lessons"] = {};
  for (let i = 0; i < n; i++) lessons[ROADMAP.lessons[i].id] = { done: doneToday && i === n - 1 ? today : "2026-11-01" };
  return state({ lessons });
}

describe("pace (spec 6.5 worked examples)", () => {
  const rows: [string, number, boolean, number, number, string][] = [
    ["2026-11-09", 0, false, 31, 31, "31 Lessons left, 31 study days to 14 December: on pace."],
    ["2026-11-09", 1, true, 30, 30, "30 Lessons left, 30 study days to 14 December: on pace."],
    ["2026-11-18", 6, false, 23, 25, "25 Lessons left, 23 study days to 14 December: 2 behind."],
    ["2026-11-18", 7, true, 22, 24, "24 Lessons left, 22 study days to 14 December: 2 behind."],
    ["2026-11-15", 6, false, 25, 25, "25 Lessons left, 25 study days to 14 December: on pace."],
    ["2026-11-09", 2, true, 30, 29, "29 Lessons left, 30 study days to 14 December: 1 ahead."],
    ["2026-12-14", 30, false, 1, 1, "1 Lesson left, 1 study day to 14 December: on pace."],
    ["2026-12-15", 29, false, 0, 2, "2 Lessons left, past 14 December."],
  ];
  for (const [today, n, doneToday, days, left, line] of rows) {
    it(`${today}, ${n} done${doneToday ? " (one today)" : ""} → ${line}`, () => {
      const s = withDone(n, today, doneToday);
      expect(studyDaysLeft(s, today)).toBe(days);
      expect(lessonsLeft(s)).toBe(left);
      expect(paceLine(s, today)).toBe(line);
    });
  }

  it("all 31 done", () => {
    expect(paceLine(withDone(31, "2026-12-10", true), "2026-12-10")).toBe("All 31 Lessons done.");
    expect(paceLine(withDone(31, "2026-12-20", false), "2026-12-20")).toBe("All 31 Lessons done.");
  });

  it("singular wording: 1 Lesson, 1 study day; plural otherwise", () => {
    // Sat 12-12, 30 done: Sat and Mon 12-14 left → 2 study days, 1 Lesson.
    expect(paceLine(withDone(30, "2026-12-12", false), "2026-12-12")).toBe(
      "1 Lesson left, 2 study days to 14 December: 1 ahead.",
    );
    // Sun 12-13, 29 done: only Mon 12-14 left → 1 study day, 2 Lessons.
    expect(paceLine(withDone(29, "2026-12-13", false), "2026-12-13")).toBe(
      "2 Lessons left, 1 study day to 14 December: 1 behind.",
    );
    expect(paceLine(withDone(30, "2026-12-15", false), "2026-12-15")).toBe("1 Lesson left, past 14 December.");
  });

  it("done today on TARGET leaves 0 study days", () => {
    const s = withDone(29, "2026-12-14", true);
    expect(studyDaysLeft(s, "2026-12-14")).toBe(0);
    expect(paceLine(s, "2026-12-14")).toBe("2 Lessons left, 0 study days to 14 December: 2 behind.");
  });

  it("a Lesson done on another day does not move the start", () => {
    expect(studyDaysLeft(withDone(3, "2026-11-09", false), "2026-11-09")).toBe(31);
  });

  it("ignores ids not on the Roadmap (stale or renamed)", () => {
    const s = withDone(3, "2026-11-09", false);
    s.lessons["renamed-old"] = { done: "2026-11-09" };
    expect(lessonsLeft(s)).toBe(28);
    expect(studyDaysLeft(s, "2026-11-09")).toBe(31);
  });

  it("Roadmap has TOTAL_LESSONS Lessons, 8 Stages, unique ids", () => {
    expect(ROADMAP.lessons).toHaveLength(TOTAL_LESSONS);
    expect(ROADMAP.stages).toHaveLength(8);
    expect(ROADMAP_IDS.size).toBe(TOTAL_LESSONS);
    expect(ROADMAP.lessons[0].order).toBe(1);
  });
});

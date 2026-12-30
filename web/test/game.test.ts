import { describe, expect, it } from "vitest";
import {
  XP_RULES,
  badges,
  dayCleared,
  levelOf,
  levelStart,
  longestStreak,
  nextBoss,
  nextUnlocks,
  quests,
  rewardsBetween,
  stepWeeks,
  worldMap,
  xpBreakdown,
  xpToday,
  type Badge,
  questById,
  questCleared,
} from "../src/logic/game";
import { todayPicks } from "../src/logic/neetcode";
import { setSolved } from "../src/logic/neetcode-list";
import { streak } from "../src/logic/streak";
import { ROADMAP } from "../src/content/roadmap";
import { lessons } from "../src/content/lessons";
import { STEPS } from "../src/content/videos";
import { MAIN_STEPS, finalStep } from "../src/logic/videoPlan";
import { PROBLEMS, PROBLEM_BY_SLUG, listById } from "../src/data/neetcode";

const NC75 = listById("nc75").problems;
import type { StateV2 } from "../src/logic/state";
import { done, lesson, state } from "./session";

const MON = "2026-11-16";
const id = (order: number) => ROADMAP.lessons[order - 1].id;

// Lessons 1 and 2 as concept Lessons with 4 and 2 questions, Lesson 23 as a design Lesson, Lesson 31 the mock.
const L1 = lesson(id(1), 1, ["a", "b", "c", "d"]);
const L2 = lesson(id(2), 2, ["a", "b"]);
const L23 = lesson(id(23), 23, ["a", "b", "c"], "design");
const L31 = lesson(id(31), 31, [], "mock");
const WRITTEN = [L1, L2, L23, L31];

describe("levels", () => {
  it("level n starts at 50·n·(n−1) XP", () => {
    expect([1, 2, 3, 4, 5, 6, 11].map(levelStart)).toEqual([0, 100, 300, 600, 1000, 1500, 5500]);
  });

  it("boundaries: the threshold itself is the new level", () => {
    expect(levelOf(0)).toEqual({ level: 1, title: "Intern", into: 0, span: 100, toNext: 100, pct: 0 });
    expect(levelOf(99).level).toBe(1);
    expect(levelOf(100)).toMatchObject({ level: 2, title: "Intern", into: 0, span: 200, toNext: 200 });
    expect(levelOf(299)).toMatchObject({ level: 2, toNext: 1 });
    expect(levelOf(300)).toMatchObject({ level: 3, title: "Junior" });
    expect(levelOf(450)).toMatchObject({ level: 3, into: 150, span: 300, pct: 0.5 });
  });

  it("titles go Intern, Junior, Engineer, Senior, Staff, then Principal from level 11", () => {
    const titleAt = (n: number) => levelOf(levelStart(n)).title;
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 20].map(titleAt)).toEqual([
      "Intern", "Intern", "Junior", "Junior", "Engineer", "Engineer",
      "Senior", "Senior", "Staff", "Staff", "Principal", "Principal",
    ]);
  });
});

describe("xpBreakdown", () => {
  it("0 for an empty state", () => {
    expect(xpBreakdown(state(), WRITTEN).total).toBe(0);
  });

  it("Lessons: kind XP plus 10 per Got it (questions without a recall card)", () => {
    const s = state({
      lessons: done([L1.id, MON], [L23.id, MON], [L31.id, MON]),
      recall: { [`${L1.id}#b`]: { box: 0, due: "2026-11-17" }, [`${L1.id}#d`]: { box: 2, due: null, seen: MON } },
    });
    const xp = xpBreakdown(s, WRITTEN);
    // L1: 100 + 2 got × 10. L23: 150 + 3 × 10. L31: 300 (no Recall check).
    expect(xp.lessons).toBe(120 + 180 + 300);
    // Card d was answered in Warm-up and retired: 10 + 15.
    expect(xp.warmup).toBe(25);
    expect(xp.total).toBe(625);
  });

  it("a done Lesson with no file counts as a concept Lesson", () => {
    expect(xpBreakdown(state({ lessons: done([id(5), MON]) }), WRITTEN).lessons).toBe(XP_RULES.lesson);
  });

  it("Warm-up counts each question once, whatever its box", () => {
    const s = state({
      recall: {
        "x#1": { box: 0, due: MON },
        "x#2": { box: 1, due: "2026-11-19", seen: MON },
        "x#3": { box: 0, due: "2026-11-17", seen: "2026-11-10" },
      },
    });
    expect(xpBreakdown(s, WRITTEN).warmup).toBe(20);
  });

  it("NeetCode by difficulty, once per problem, \"before\" included, unknown slugs ignored", () => {
    const s = state({
      solved: {
        "two-integer-sum": "before",
        "longest-substring-without-duplicates": MON,
        "nope-not-a-problem": MON,
        "trapping-rain-water": MON,
      },
    });
    expect(PROBLEM_BY_SLUG.get("two-integer-sum")?.difficulty).toBe("E");
    expect(PROBLEM_BY_SLUG.get("longest-substring-without-duplicates")?.difficulty).toBe("M");
    expect(PROBLEM_BY_SLUG.get("trapping-rain-water")?.difficulty).toBe("H");
    // Two Sum is in all three lists and still counts once.
    expect(xpBreakdown(s, WRITTEN).neetcode).toBe(10 + 20 + 30);
  });

  it("a fresh seed has 0 XP; \"before\" marks from imported data still count", () => {
    expect(xpBreakdown(state(), WRITTEN).total).toBe(0);
    const marked = NC75.slice(0, 3);
    const solved = Object.fromEntries(marked.map((p) => [p.slug, "before" as const]));
    const expected = marked.reduce((t, p) => t + XP_RULES.solve[p.difficulty], 0);
    expect(xpBreakdown(state({ solved }), WRITTEN).total).toBe(expected);
    expect(expected).toBeGreaterThan(0);
  });

  it("ticked Steps: a finished Lesson's XP each; unknown ids ignored", () => {
    const s = state({ videos: { caching: MON, "api-design": "2026-11-14", "not-a-step": MON } });
    expect(xpBreakdown(s, WRITTEN)).toMatchObject({ videos: 2 * XP_RULES.lesson, total: 2 * XP_RULES.lesson });
    // Finished Lessons keep counting next to them.
    expect(xpBreakdown({ ...s, lessons: done([id(5), MON]) }, WRITTEN).total).toBe(3 * XP_RULES.lesson);
  });

  it("Shaky reviews 5 each", () => {
    const s = state({ reviews: [{ slug: "two-integer-sum", date: MON }, { slug: "two-integer-sum", date: "2026-11-20" }] });
    expect(xpBreakdown(s, WRITTEN)).toMatchObject({ reviews: 10, total: 10 });
  });
});

describe("xpToday", () => {
  it("sums only work dated today", () => {
    const s = state({
      lessons: done([L1.id, MON], [L2.id, "2026-11-14"]),
      recall: { "x#1": { box: 2, due: null, seen: MON }, "x#2": { box: 1, due: "2026-11-19", seen: "2026-11-14" } },
      solved: { "two-integer-sum": MON, "valid-palindrome": "2026-11-14", "is-anagram": "before" },
      reviews: [{ slug: "two-integer-sum", date: MON }, { slug: "is-anagram", date: "2026-11-13" }],
    });
    // L1 140 (4 got) + Warm-up 10 + retired 15 + Two Sum 10 + review 5.
    expect(xpToday(s, WRITTEN, MON)).toBe(140 + 25 + 10 + 5);
    expect(xpToday(s, WRITTEN, "2026-11-17")).toBe(0);
  });

  it("includes Steps ticked today", () => {
    const s = state({ videos: { caching: MON, "api-design": "2026-11-14", "not-a-step": MON } });
    expect(xpToday(s, WRITTEN, MON)).toBe(XP_RULES.lesson);
  });
});

describe("quests", () => {
  it("daily order: Warm-up, NeetCode, Step", () => {
    const s = state({ recall: { [`${L1.id}#a`]: { box: 0, due: MON } } });
    expect(quests(s, WRITTEN, MON).map((q) => q.id)).toEqual(["warmup", "neetcode", "step"]);
  });

  it("no Warm-up quest until a question for it exists; from then on it counts, due or not", () => {
    expect(quests(state(), WRITTEN, MON).map((q) => q.id)).toEqual(["neetcode", "step"]);
    const later = state({ recall: { [`${L1.id}#a`]: { box: 0, due: "2026-11-17" } } });
    expect(quests(later, WRITTEN, MON)[0]).toMatchObject({ id: "warmup", status: "free", xp: 0, progress: { done: 0, total: 0 } });
    const retired = state({ recall: { [`${L1.id}#a`]: { box: 2, due: null } } });
    expect(quests(retired, WRITTEN, MON)).toHaveLength(3);
  });

  it("first run: NeetCode and Step 1 open", () => {
    const [n, l] = quests(state(), WRITTEN, MON);
    expect(l).toMatchObject({ id: "step", status: "todo", xp: XP_RULES.lesson, step: STEPS[0] });
    const picks = todayPicks(state(), MON);
    expect(n).toMatchObject({
      id: "neetcode",
      status: "todo",
      xp: picks.reduce((t, p) => t + XP_RULES.solve[p.difficulty], 0),
      progress: { done: 0, total: picks.length },
    });
    expect(dayCleared([n, l])).toBe(false);
  });

  it("Step quest: done today names the last Step ticked today and the XP earned", () => {
    const s = state({ videos: { [STEPS[0].id]: MON, [STEPS[1].id]: MON } });
    expect(questById(quests(s, WRITTEN, MON), "step")).toMatchObject({ status: "done", xp: 2 * XP_RULES.lesson, step: STEPS[1] });
    // Next day the next Step is the quest again.
    expect(questById(quests(s, WRITTEN, "2026-11-17"), "step")).toMatchObject({ status: "todo", step: STEPS[2] });
  });

  it("Step quest: catch-up in order, the first unticked Step even when a later one is ticked", () => {
    const s = state({ videos: { [STEPS[0].id]: "2026-11-10", [STEPS[2].id]: "2026-11-11" } });
    expect(questById(quests(s, WRITTEN, MON), "step")).toMatchObject({ status: "todo", step: STEPS[1] });
  });

  it("Step quest: free once every Step is ticked", () => {
    const s = state({ videos: Object.fromEntries(STEPS.map((x) => [x.id, "2026-11-10"])) });
    expect(questById(quests(s, WRITTEN, MON), "step")).toMatchObject({ status: "free", xp: 0 });
    expect(questById(quests(s, WRITTEN, MON), "step").step).toBeUndefined();
  });

  it("Step quest: free once every main Step is ticked, and the next extra is still offered", () => {
    const s = state({ videos: Object.fromEntries(MAIN_STEPS.map((x) => [x.id, "2026-11-10"])) });
    const q = questById(quests(s, WRITTEN, MON), "step");
    expect(q).toMatchObject({ status: "free", xp: 0, step: STEPS[MAIN_STEPS.length] });
    expect(q.step?.extra).toBe(true);
    expect(questCleared(q)).toBe(true);
  });

  it("Step quest: a main Step left keeps it open", () => {
    const videos = Object.fromEntries(MAIN_STEPS.slice(0, -1).map((x) => [x.id, "2026-11-10"]));
    expect(questById(quests(state({ videos }), WRITTEN, MON), "step")).toMatchObject({ status: "todo", step: finalStep() });
  });

  it("Step quest: finishing a Lesson does not clear it (Lessons are optional reading)", () => {
    expect(questById(quests(state({ lessons: done([L1.id, MON]) }), WRITTEN, MON), "step").status).toBe("todo");
  });

  it("Warm-up quest: due, skipped, done", () => {
    const due = state({ recall: { [`${L1.id}#a`]: { box: 0, due: MON }, [`${L1.id}#b`]: { box: 1, due: "2026-11-15" } } });
    expect(questById(quests(due, WRITTEN, MON), "warmup")).toMatchObject({ status: "todo", xp: 20, progress: { done: 0, total: 2 } });
    expect(questById(quests(due, WRITTEN, MON, true), "warmup")).toMatchObject({ status: "skipped" });
    const half = state({ recall: { [`${L1.id}#a`]: { box: 1, due: "2026-11-19", seen: MON }, [`${L1.id}#b`]: { box: 1, due: "2026-11-15" } } });
    expect(questById(quests(half, WRITTEN, MON), "warmup")).toMatchObject({ status: "todo", xp: 10, progress: { done: 1, total: 2 } });
    const all = state({ recall: { [`${L1.id}#a`]: { box: 1, due: "2026-11-19", seen: MON }, [`${L1.id}#b`]: { box: 2, due: null, seen: MON } } });
    expect(questById(quests(all, WRITTEN, MON), "warmup")).toMatchObject({ status: "done", xp: 10 + 25, progress: { done: 2, total: 2 } });
  });

  it("Warm-up quest: free when nothing is due and nothing was answered today", () => {
    const s = state({ recall: { [`${L1.id}#a`]: { box: 1, due: "2026-11-20" } } });
    expect(questById(quests(s, WRITTEN, MON), "warmup").status).toBe("free");
  });

  it("NeetCode quest: done when every pick is solved today, unticking reopens it", () => {
    let s = state();
    const picks = todayPicks(s, MON);
    for (const p of picks) s = setSolved(s, p.slug, true, MON);
    const q = questById(quests(s, WRITTEN, MON), "neetcode");
    expect(q).toMatchObject({ status: "done", progress: { done: picks.length, total: picks.length } });
    expect(q.xp).toBe(picks.reduce((t, p) => t + XP_RULES.solve[p.difficulty], 0));
    s = setSolved(s, picks[0].slug, false, MON);
    expect(questById(quests(s, WRITTEN, MON), "neetcode").status).toBe("todo");
  });

  it("NeetCode quest: free when the picked list has nothing left", () => {
    const all = Object.fromEntries(PROBLEMS.map((p) => [p.slug, "before"]));
    expect(questById(quests(state({ solved: all }), WRITTEN, MON), "neetcode")).toMatchObject({ status: "free", xp: 0 });
  });

  it("NeetCode quest: the picked list comes first; the others do not count", () => {
    const all75 = Object.fromEntries(NC75.map((p) => [p.slug, "before"]));
    expect(questById(quests(state({ solved: all75, list: "nc75" }), WRITTEN, MON), "neetcode").status).toBe("free");
    expect(questById(quests(state({ solved: all75, list: "nc150" }), WRITTEN, MON), "neetcode").status).toBe("todo");
  });

  it("NeetCode quest: finishing the picked list stays done that day, then is a free clear; nothing moves on", () => {
    const last = NC75[NC75.length - 1];
    const before = Object.fromEntries(NC75.filter((p) => p !== last).map((p) => [p.slug, "before"]));
    let s = state({ videos: { [STEPS[0].id]: MON }, solved: before, list: "nc75" });
    expect(todayPicks(s, MON)[0].slug).toBe(last.slug);
    s = setSolved(s, last.slug, true, MON);
    const q = questById(quests(s, WRITTEN, MON), "neetcode");
    expect(q).toMatchObject({ status: "done", xp: XP_RULES.solve[last.difficulty], progress: { done: 1, total: 1 } });
    expect(dayCleared(quests(s, WRITTEN, MON))).toBe(true);
    expect(questById(quests(s, WRITTEN, "2026-11-17"), "neetcode")).toMatchObject({ status: "free" });
  });

  it("day cleared: every quest done or free; a skipped Warm-up never clears", () => {
    let s = state({ videos: { [STEPS[0].id]: MON } });
    for (const p of todayPicks(s, MON)) s = setSolved(s, p.slug, true, MON);
    expect(dayCleared(quests(s, WRITTEN, MON))).toBe(true);
    const withDue = { ...s, recall: { [`${L1.id}#a`]: { box: 0 as const, due: MON } } };
    expect(dayCleared(quests(withDue, WRITTEN, MON))).toBe(false);
    expect(dayCleared(quests(withDue, WRITTEN, MON, true))).toBe(false);
  });
});

describe("rewardsBetween", () => {
  const base = { today: MON, external: 0, synced: 0, xp: 280, level: 2, cleared: false };

  it("XP gain, level up and Day cleared when they go up in this tab", () => {
    expect(rewardsBetween(base, { ...base, xp: 320, level: 3, cleared: true }, false)).toEqual({
      xpGain: 40,
      levelUp: true,
      dayCleared: true,
    });
    expect(rewardsBetween(base, { ...base, xp: 260 }, false)).toEqual({ xpGain: 0, levelUp: false, dayCleared: false });
  });

  it("nothing for a write from another tab, a sync, a new day, or the Backup screen", () => {
    const up = { ...base, xp: 5000, level: 10, cleared: true };
    const none = { xpGain: 0, levelUp: false, dayCleared: false };
    expect(rewardsBetween(base, { ...up, external: 1 }, false)).toEqual(none);
    expect(rewardsBetween(base, { ...up, synced: 1 }, false)).toEqual(none);
    expect(rewardsBetween(base, { ...up, today: "2026-11-17" }, false)).toEqual(none);
    expect(rewardsBetween(base, up, true)).toEqual(none);
  });
});

/** One active day per entry: each a solve of a different problem. */
function activeOn(...days: string[]): StateV2 {
  return state({ solved: Object.fromEntries(days.map((d, i) => [PROBLEMS[i].slug, d])) });
}

describe("longestStreak (rule 6.3 over all time)", () => {
  it("0 with no active day", () => {
    expect(longestStreak(state())).toBe(0);
  });

  it("finds the longest run, not the latest", () => {
    // Tue-Thu (3), gap Fri, then Sat only.
    expect(longestStreak(activeOn("2026-11-10", "2026-11-11", "2026-11-12", "2026-11-14"))).toBe(3);
  });

  it("an empty Sunday is skipped, an active Sunday counts", () => {
    expect(longestStreak(activeOn("2026-11-13", "2026-11-14", "2026-11-16"))).toBe(3);
    expect(longestStreak(activeOn("2026-11-14", "2026-11-15", "2026-11-16"))).toBe(3);
  });

  it("an empty weekday breaks the run", () => {
    expect(longestStreak(activeOn("2026-11-12", "2026-11-14"))).toBe(1);
  });

  it("counts a day of Shaky reviews alone", () => {
    const s = { ...activeOn("2026-11-10", "2026-11-12"), reviews: [{ slug: PROBLEMS[0].slug, date: "2026-11-11" }] };
    expect(longestStreak(s)).toBe(3);
  });

  it("never below the current streak", () => {
    const s = activeOn("2026-11-12", "2026-11-13", "2026-11-14", "2026-11-16");
    expect(longestStreak(s)).toBe(streak(s, "2026-11-16"));
  });
});

describe("badges", () => {
  const byId = (bs: Badge[]) => Object.fromEntries(bs.map((b) => [b.id, b]));

  it("22 badges, none earned on the seed", () => {
    const bs = badges(state());
    expect(bs).toHaveLength(22);
    expect(new Set(bs.map((b) => b.id)).size).toBe(22);
    expect(bs.filter((b) => b.earned)).toEqual([]);
  });

  it("Roadmap: Stage cleared with progress; Lessons alone earn no Step badge", () => {
    const stage1 = ROADMAP.stages[0].lessons.map((l): [string, string] => [l.id, MON]);
    const b = byId(badges(state({ lessons: done(...stage1, [id(31), MON]) })));
    expect(b["stage-1"]).toMatchObject({ earned: true, progress: { done: 5, total: 5 } });
    expect(b["stage-2"]).toMatchObject({ earned: false, progress: { done: 0, total: 5 } });
    expect(b["stage-8"]).toMatchObject({ earned: false, progress: { done: 1, total: 5 } });
    expect(b["first-step"].earned).toBe(false);
    expect(b["final-boss"].earned).toBe(false);
  });

  it("first step from any ticked Step, final boss from the last main Step, with the extras unticked", () => {
    const first = byId(badges(state({ videos: { [STEPS[3].id]: MON } })));
    expect(first["first-step"].earned).toBe(true);
    expect(first["final-boss"].earned).toBe(false);
    const lastMain = byId(badges(state({ videos: { [finalStep().id]: MON } })));
    expect(lastMain["final-boss"].earned).toBe(true);
    const lastExtra = byId(badges(state({ videos: { [STEPS[STEPS.length - 1].id]: MON } })));
    expect(lastExtra["final-boss"].earned).toBe(false);
  });

  it("streak badges use the longest run, so they stay after the streak breaks", () => {
    const s = activeOn("2026-11-09", "2026-11-10", "2026-11-11");
    expect(streak(s, "2026-11-20")).toBe(0);
    const b = byId(badges(s));
    expect(b["streak-3"].earned).toBe(true);
    expect(b["streak-7"]).toMatchObject({ earned: false, progress: { done: 3, total: 7 } });
  });

  it("NeetCode: first Hard, solve counts, Blind 75 (every NeetCode 75 problem, Hards included)", () => {
    const easyMedium = NC75.filter((p) => p.difficulty !== "H");
    const solved = { ...Object.fromEntries(easyMedium.map((p) => [p.slug, "before"])), "trapping-rain-water": MON };
    let b = byId(badges(state({ solved })));
    expect(b["blind-75"]).toMatchObject({ earned: false, progress: { done: 68, total: 75 } });
    expect(b["first-hard"].earned).toBe(true);
    expect(b["solved-50"].earned).toBe(true);
    expect(b["solved-100"]).toMatchObject({ earned: false, progress: { done: 69, total: 100 } });
    b = byId(badges(state({ solved: Object.fromEntries(NC75.map((p) => [p.slug, MON])) })));
    expect(b["blind-75"].earned).toBe(true);
  });

  it("habits: Warm-up answer, retired question, Shaky review, backup", () => {
    const b = byId(
      badges(
        state({
          recall: { "x#1": { box: 2, due: null, seen: MON } },
          reviews: [{ slug: "two-integer-sum", date: MON }],
          lastExport: MON,
        }),
      ),
    );
    expect(["first-warmup", "retired", "review", "backup"].map((k) => b[k].earned)).toEqual([true, true, true, true]);
  });

  it("next unlocks: closest to done first, started ones only", () => {
    // Stage 4 (2 Lessons) half done, Stage 1 a fifth; 10 of 50 solved (20%) via "before" marks.
    const solved = Object.fromEntries(NC75.slice(0, 10).map((p) => [p.slug, "before" as const]));
    const s = state({ lessons: done([id(17), MON], [id(1), MON]), solved });
    const next = nextUnlocks(badges(s));
    expect(next[0].id).toBe("stage-4");
    const frac = (b: (typeof next)[number]) => b.progress!.done / b.progress!.total;
    expect(next.map(frac)).toEqual([...next.map(frac)].sort((x, y) => y - x));
    expect(next.every((b) => !b.earned && b.progress!.done > 0)).toBe(true);
    expect(next.length).toBeLessThanOrEqual(3);
  });
});

describe("stepWeeks and nextBoss (spec 4.4)", () => {
  // Start Fri 2026-11-13: Fri, Sat, then Monday-to-Saturday weeks; Sundays are off.
  const START = "2026-11-13";
  const nodes = (s: StateV2, today = MON) => stepWeeks(s, today).flatMap((w) => w.nodes);

  it("groups the 40 Steps by calendar week of the learner's dates", () => {
    const weeks = stepWeeks(state({ start: START }), MON);
    expect(weeks.map((w) => [w.n, w.nodes.length])).toEqual([[1, 2], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 2]]);
    const all = weeks.flatMap((w) => w.nodes);
    expect(all.map((n) => n.order)).toEqual(STEPS.map((_, i) => i + 1));
    expect(all[0].date).toBe("2026-11-13");
    expect(all[2].date).toBe("2026-11-16"); // Step 3: Mon Nov 16
    expect(all[39].date).toBe("2026-12-29"); // Step 40: Tue Dec 29
  });

  it("a Sunday start begins on the Monday after", () => {
    const weeks = stepWeeks(state({ start: "2026-11-15" }), MON);
    expect(weeks[0].nodes[0].date).toBe("2026-11-16");
    expect(weeks.map((w) => w.nodes.length)).toEqual([6, 6, 6, 6, 6, 6, 4]);
  });

  it("no start date yet: today is Day 1", () => {
    expect(nodes(state(), MON)[0].date).toBe(MON);
  });

  it("design and redo Steps are mini-bosses, the last main Step the final boss", () => {
    for (const n of nodes(state({ start: START }))) {
      const board = n.kind === "your-turn" || n.kind === "redo";
      expect(n.boss).toBe(n.id === finalStep().id ? "final" : board ? "mini" : null);
    }
  });

  it("done / here / todo and week status, with catch-up in order", () => {
    const s = state({ start: START, videos: { [STEPS[0].id]: START, [STEPS[1].id]: START, [STEPS[3].id]: MON } });
    const weeks = stepWeeks(s, MON);
    expect(weeks.map((w) => w.status)).toEqual(["cleared", "current", "ahead", "ahead", "ahead", "ahead", "ahead", "ahead"]);
    expect(weeks[1].done).toBe(1);
    expect(weeks[1].nodes.slice(0, 2).map((n) => [n.status, n.here])).toEqual([
      ["next", true],
      ["done", false],
    ]);
    const later = stepWeeks(state({ start: START, videos: { [STEPS[2].id]: MON } }), MON);
    expect(later[0].status).toBe("current");
    expect(later.slice(1).map((w) => w.status)).toEqual(["ahead", "ahead", "ahead", "ahead", "ahead", "ahead", "ahead"]);
  });

  it("next boss counts Steps from the next one; 0 when the boss is next; none when all done", () => {
    const firstBoss = STEPS.findIndex((x) => x.kind === "your-turn") + 1;
    expect(nextBoss(stepWeeks(state({ start: START }), MON))).toMatchObject({ node: { order: firstBoss }, inSteps: firstBoss - 1 });
    const upTo = Object.fromEntries(STEPS.slice(0, firstBoss - 1).map((x) => [x.id, MON]));
    expect(nextBoss(stepWeeks(state({ start: START, videos: upTo }), MON))?.inSteps).toBe(0);
    const all = Object.fromEntries(STEPS.map((x) => [x.id, MON]));
    expect(nextBoss(stepWeeks(state({ start: START, videos: all }), MON))).toBeNull();
  });

  it("the final boss is the last next boss: an extra mini-boss never follows it", () => {
    const beforeFinal = Object.fromEntries(MAIN_STEPS.slice(0, -1).map((x) => [x.id, MON]));
    expect(nextBoss(stepWeeks(state({ start: START, videos: beforeFinal }), MON))).toMatchObject({ node: { id: finalStep().id }, inSteps: 0 });
    const mainDone = Object.fromEntries(MAIN_STEPS.map((x) => [x.id, MON]));
    const weeks = stepWeeks(state({ start: START, videos: mainDone }), MON);
    expect(weeks.flatMap((w) => w.nodes).some((n) => n.here && n.extra)).toBe(true); // an extra is still next
    expect(nextBoss(weeks)).toBeNull();
  });
});

describe("worldMap (optional reading: Lessons)", () => {
  it("8 worlds, 31 nodes; design Lessons are mini-bosses and Lesson 31 the final boss", () => {
    const worlds = worldMap(state(), lessons);
    expect(worlds).toHaveLength(8);
    const nodes = worlds.flatMap((w) => w.nodes);
    expect(nodes).toHaveLength(31);
    for (const n of nodes) {
      const kind = lessons.find((l) => l.id === n.id)?.kind;
      expect(n.boss).toBe(kind === "mock" ? "final" : kind === "design" ? "mini" : null);
    }
    expect(nodes[30].boss).toBe("final");
  });

  it("world status is cleared or ahead, and no node is here", () => {
    const s = state({ lessons: { ...done(...ROADMAP.stages[0].lessons.map((l): [string, string] => [l.id, MON])), [id(8)]: { at: "idea" } } });
    const worlds = worldMap(s, lessons);
    expect(worlds[0]).toMatchObject({ status: "cleared", done: 5 });
    expect(worlds.slice(1).every((w) => w.status === "ahead")).toBe(true);
    const w2 = worlds[1].nodes;
    expect(w2[0]).toMatchObject({ order: 6, status: "todo" });
    expect(w2[2]).toMatchObject({ order: 8, status: "resume" });
    expect(worlds[0].nodes.every((n) => n.status === "done")).toBe(true);
    expect(worlds.flatMap((w) => w.nodes).some((n) => n.here)).toBe(false);
  });

  describe("node status (spec 4.4)", () => {
    const status = (s: StateV2, lessonId: string, written = lessons) =>
      worldMap(s, written).flatMap((w) => w.nodes).find((n) => n.id === lessonId)!.status;

    it("done", () => {
      expect(status(state({ lessons: { [id(1)]: { done: "2026-11-01" } } }), id(1))).toBe("done");
    });
    it("done beats at and marks", () => {
      expect(status(state({ lessons: { [id(1)]: { done: "2026-11-01", at: "idea", marks: { x: "got" } } } }), id(1))).toBe("done");
    });
    it("resume from at", () => {
      expect(status(state({ lessons: { [id(1)]: { at: "idea" } } }), id(1))).toBe("resume");
    });
    it("resume from marks", () => {
      expect(status(state({ lessons: { [id(1)]: { marks: { x: "got" } } } }), id(1))).toBe("resume");
    });
    it("empty marks is todo, not resume", () => {
      expect(status(state({ lessons: { [id(1)]: { marks: {} } } }), id(1))).toBe("todo");
    });
    it("resume for a later Lesson", () => {
      expect(status(state({ lessons: { [id(2)]: { at: "idea" } } }), id(2))).toBe("resume");
    });
    it("unwritten when the Lesson has no file", () => {
      expect(status(state(), id(1), lessons.filter((l) => l.id !== id(1)))).toBe("unwritten");
    });
  });
});

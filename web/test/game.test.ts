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
  worldMap,
  xpBreakdown,
  xpToday,
  type Badge,
  questById,
} from "../src/logic/game";
import { todayPicks } from "../src/logic/neetcode";
import { setSolved } from "../src/logic/neetcode-list";
import { streak } from "../src/logic/streak";
import { ROADMAP } from "../src/content/roadmap";
import { lessons } from "../src/content/lessons";
import { PHASES, PROBLEM_BY_SLUG } from "../src/data/neetcode";
import type { StateV2 } from "../src/logic/state";
import { done, lesson, state } from "./session";

const MON = "2026-11-16";
const id = (order: number) => ROADMAP.lessons[order - 1].id;
/** Fresh state (the seed is already empty), so XP starts at 0. */
const clean = (patch: Partial<StateV2> = {}) => state({ solved: { p1: {}, p2: {} }, ...patch });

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
    expect(xpBreakdown(clean(), WRITTEN).total).toBe(0);
  });

  it("Lessons: kind XP plus 10 per Got it (questions without a recall card)", () => {
    const s = clean({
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
    expect(xpBreakdown(clean({ lessons: done([id(5), MON]) }), WRITTEN).lessons).toBe(XP_RULES.lesson);
  });

  it("Warm-up counts each question once, whatever its box", () => {
    const s = clean({
      recall: {
        "x#1": { box: 0, due: MON },
        "x#2": { box: 1, due: "2026-11-19", seen: MON },
        "x#3": { box: 0, due: "2026-11-17", seen: "2026-11-10" },
      },
    });
    expect(xpBreakdown(s, WRITTEN).warmup).toBe(20);
  });

  it("NeetCode by difficulty, per Phase, \"before\" included, unknown slugs ignored", () => {
    const s = clean({
      solved: {
        p1: { "two-integer-sum": "before", "longest-substring-without-duplicates": MON, "nope-not-a-problem": MON },
        p2: { "two-integer-sum": MON, "trapping-rain-water": MON },
      },
    });
    expect(PROBLEM_BY_SLUG.get("two-integer-sum")?.difficulty).toBe("E");
    expect(PROBLEM_BY_SLUG.get("longest-substring-without-duplicates")?.difficulty).toBe("M");
    expect(PROBLEM_BY_SLUG.get("trapping-rain-water")?.difficulty).toBe("H");
    // Two Sum in both Phases (Phase 2 is from scratch) counts twice.
    expect(xpBreakdown(s, WRITTEN).neetcode).toBe(10 + 20 + 10 + 30);
  });

  it("a fresh seed has 0 XP; \"before\" marks from imported data still count", () => {
    expect(xpBreakdown(state(), WRITTEN).total).toBe(0);
    const marked = PHASES[0].problems.slice(0, 3);
    const solved = { p1: Object.fromEntries(marked.map((p) => [p.slug, "before" as const])), p2: {} };
    const expected = marked.reduce((t, p) => t + XP_RULES.solve[p.difficulty], 0);
    expect(xpBreakdown(state({ solved }), WRITTEN).total).toBe(expected);
    expect(expected).toBeGreaterThan(0);
  });

  it("Shaky reviews 5 each", () => {
    const s = clean({ reviews: [{ slug: "two-integer-sum", date: MON }, { slug: "two-integer-sum", date: "2026-11-20" }] });
    expect(xpBreakdown(s, WRITTEN)).toMatchObject({ reviews: 10, total: 10 });
  });
});

describe("xpToday", () => {
  it("sums only work dated today", () => {
    const s = clean({
      lessons: done([L1.id, MON], [L2.id, "2026-11-14"]),
      recall: { "x#1": { box: 2, due: null, seen: MON }, "x#2": { box: 1, due: "2026-11-19", seen: "2026-11-14" } },
      solved: { p1: { "two-integer-sum": MON, "valid-palindrome": "2026-11-14", "is-anagram": "before" }, p2: {} },
      reviews: [{ slug: "two-integer-sum", date: MON }, { slug: "is-anagram", date: "2026-11-13" }],
    });
    // L1 140 (4 got) + Warm-up 10 + retired 15 + Two Sum 10 + review 5.
    expect(xpToday(s, WRITTEN, MON)).toBe(140 + 25 + 10 + 5);
    expect(xpToday(s, WRITTEN, "2026-11-17")).toBe(0);
  });
});

describe("quests", () => {
  it("daily order: Warm-up, NeetCode, Lesson", () => {
    expect(quests(state(), WRITTEN, MON).map((q) => q.id)).toEqual(["warmup", "neetcode", "lesson"]);
  });

  it("first run: Warm-up free, NeetCode and Lesson open", () => {
    const [w, n, l] = quests(state(), WRITTEN, MON);
    expect(l).toMatchObject({ id: "lesson", status: "todo", xp: 140, lesson: L1 });
    expect(w).toMatchObject({ id: "warmup", status: "free", xp: 0, progress: { done: 0, total: 0 } });
    const picks = todayPicks(state(), MON);
    expect(n).toMatchObject({
      id: "neetcode",
      status: "todo",
      xp: picks.reduce((t, p) => t + XP_RULES.solve[p.difficulty], 0),
      progress: { done: 0, total: picks.length },
    });
    expect(dayCleared([w, n, l])).toBe(false);
  });

  it("Lesson quest: done today shows the finished Lesson and the XP it earned", () => {
    const s = state({ lessons: done([L1.id, MON]), recall: { [`${L1.id}#a`]: { box: 0, due: "2026-11-17" } } });
    expect(questById(quests(s, WRITTEN, MON), "lesson")).toMatchObject({ status: "done", xp: 130, lesson: L1 });
    // Next day the next Lesson is the quest again.
    expect(questById(quests(s, WRITTEN, "2026-11-17"), "lesson")).toMatchObject({ status: "todo", lesson: L2, xp: 120 });
  });

  it("Lesson quest: mini-boss and final boss XP", () => {
    const upTo = (n: number) => done(...WRITTEN.slice(0, n).map((l): [string, string] => [l.id, "2026-11-10"]));
    expect(questById(quests(state({ lessons: upTo(2) }), WRITTEN, MON), "lesson")).toMatchObject({ lesson: L23, xp: 180 });
    expect(questById(quests(state({ lessons: upTo(3) }), WRITTEN, MON), "lesson")).toMatchObject({ lesson: L31, xp: 300 });
  });

  it("Lesson quest: free once every written Lesson is done", () => {
    const s = state({ lessons: done(...WRITTEN.map((l): [string, string] => [l.id, "2026-11-10"])) });
    expect(questById(quests(s, WRITTEN, MON), "lesson")).toMatchObject({ status: "free", xp: 0 });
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
    for (const p of picks) s = setSolved(s, "p1", p.slug, true, MON);
    const q = questById(quests(s, WRITTEN, MON), "neetcode");
    expect(q).toMatchObject({ status: "done", progress: { done: picks.length, total: picks.length } });
    expect(q.xp).toBe(picks.reduce((t, p) => t + XP_RULES.solve[p.difficulty], 0));
    s = setSolved(s, "p1", picks[0].slug, false, MON);
    expect(questById(quests(s, WRITTEN, MON), "neetcode").status).toBe("todo");
  });

  it("NeetCode quest: free when the current Phase has nothing left", () => {
    const all = Object.fromEntries(PHASES[1].problems.map((p) => [p.slug, "before"]));
    const s = state({ solved: { p1: { ...all }, p2: { ...all } } });
    expect(questById(quests(s, WRITTEN, MON), "neetcode")).toMatchObject({ status: "free", xp: 0 });
  });

  it("NeetCode quest: stays done on the day the last Phase 1 problem is solved", () => {
    const p1 = PHASES[0].problems;
    const last = p1[p1.length - 1];
    const before = Object.fromEntries(p1.filter((p) => p !== last).map((p) => [p.slug, "before"]));
    let s = state({ lessons: done([L1.id, MON]), solved: { p1: before, p2: {} } });
    expect(todayPicks(s, MON)[0].slug).toBe(last.slug); // still Phase 1
    s = setSolved(s, "p1", last.slug, true, MON); // Phase 1 complete: picks now come from Phase 2
    const q = questById(quests(s, WRITTEN, MON), "neetcode");
    expect(q).toMatchObject({ status: "done", xp: XP_RULES.solve[last.difficulty], progress: { done: 1, total: 1 } });
    expect(dayCleared(quests(s, WRITTEN, MON))).toBe(true);
    // The next day the Phase 2 picks are the quest.
    expect(questById(quests(s, WRITTEN, "2026-11-17"), "neetcode")).toMatchObject({ status: "todo", progress: { done: 0 } });
  });

  it("day cleared: every quest done or free; a skipped Warm-up never clears", () => {
    let s = state({ lessons: done([L1.id, MON]) });
    for (const p of todayPicks(s, MON)) s = setSolved(s, "p1", p.slug, true, MON);
    expect(dayCleared(quests(s, WRITTEN, MON))).toBe(true);
    const withDue = { ...s, recall: { [`${L1.id}#a`]: { box: 0 as const, due: MON } } };
    expect(dayCleared(quests(withDue, WRITTEN, MON))).toBe(false);
    expect(dayCleared(quests(withDue, WRITTEN, MON, true))).toBe(false);
  });
});

describe("rewardsBetween", () => {
  const base = { today: MON, external: 0, xp: 280, level: 2, cleared: false };

  it("XP gain, level up and Day cleared when they go up in this tab", () => {
    expect(rewardsBetween(base, { ...base, xp: 320, level: 3, cleared: true }, false)).toEqual({
      xpGain: 40,
      levelUp: true,
      dayCleared: true,
    });
    expect(rewardsBetween(base, { ...base, xp: 260 }, false)).toEqual({ xpGain: 0, levelUp: false, dayCleared: false });
  });

  it("nothing for a write from another tab, a new day, or the Backup screen", () => {
    const up = { ...base, xp: 5000, level: 10, cleared: true };
    const none = { xpGain: 0, levelUp: false, dayCleared: false };
    expect(rewardsBetween(base, { ...up, external: 1 }, false)).toEqual(none);
    expect(rewardsBetween(base, { ...up, today: "2026-11-17" }, false)).toEqual(none);
    expect(rewardsBetween(base, up, true)).toEqual(none);
  });
});

/** One active day per entry: each a Phase 2 solve of a different problem. */
function activeOn(...days: string[]): StateV2 {
  const slugs = PHASES[1].problems.map((p) => p.slug);
  return clean({ solved: { p1: {}, p2: Object.fromEntries(days.map((d, i) => [slugs[i], d])) } });
}

describe("longestStreak (rule 6.3 over all time)", () => {
  it("0 with no active day", () => {
    expect(longestStreak(clean())).toBe(0);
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

  it("Roadmap: first Lesson, Stage cleared with progress, final boss", () => {
    const stage1 = ROADMAP.stages[0].lessons.map((l): [string, string] => [l.id, MON]);
    const b = byId(badges(state({ lessons: done(...stage1, [id(31), MON]) })));
    expect(b["first-lesson"].earned).toBe(true);
    expect(b["stage-1"]).toMatchObject({ earned: true, progress: { done: 5, total: 5 } });
    expect(b["stage-2"]).toMatchObject({ earned: false, progress: { done: 0, total: 5 } });
    expect(b["stage-8"]).toMatchObject({ earned: false, progress: { done: 1, total: 5 } });
    expect(b["final-boss"].earned).toBe(true);
  });

  it("streak badges use the longest run, so they stay after the streak breaks", () => {
    const s = activeOn("2026-11-09", "2026-11-10", "2026-11-11");
    expect(streak(s, "2026-11-20")).toBe(0);
    const b = byId(badges(s));
    expect(b["streak-3"].earned).toBe(true);
    expect(b["streak-7"]).toMatchObject({ earned: false, progress: { done: 3, total: 7 } });
  });

  it("NeetCode: first Hard, distinct solves across Phases, Blind 75", () => {
    const p1 = Object.fromEntries(PHASES[0].problems.map((p) => [p.slug, "before"]));
    const b = byId(badges(state({ solved: { p1, p2: { "two-integer-sum": MON, "trapping-rain-water": MON } } })));
    expect(b["phase-1"].earned).toBe(true);
    expect(b["first-hard"].earned).toBe(true);
    // Two Sum is in both Phases: counted once.
    const n = PHASES[0].problems.length + 1;
    expect(b["solved-50"].earned).toBe(n >= 50);
    expect(b["solved-100"]).toMatchObject({ earned: false, progress: { done: Math.min(n, 100), total: 100 } });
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
    const p1 = Object.fromEntries(PHASES[0].problems.slice(0, 10).map((p) => [p.slug, "before" as const]));
    const s = state({ lessons: done([id(17), MON], [id(1), MON]), solved: { p1, p2: {} } });
    const next = nextUnlocks(badges(s));
    expect(next[0].id).toBe("stage-4");
    const frac = (b: (typeof next)[number]) => b.progress!.done / b.progress!.total;
    expect(next.map(frac)).toEqual([...next.map(frac)].sort((x, y) => y - x));
    expect(next.every((b) => !b.earned && b.progress!.done > 0)).toBe(true);
    expect(next.length).toBeLessThanOrEqual(3);
  });
});

describe("worldMap and nextBoss", () => {
  it("8 worlds, 31 nodes; design Lessons are mini-bosses and Lesson 31 the final boss", () => {
    const worlds = worldMap(state(), lessons, lessons[0].id);
    expect(worlds).toHaveLength(8);
    const nodes = worlds.flatMap((w) => w.nodes);
    expect(nodes).toHaveLength(31);
    for (const n of nodes) {
      const kind = lessons.find((l) => l.id === n.id)?.kind;
      expect(n.boss).toBe(kind === "mock" ? "final" : kind === "design" ? "mini" : null);
    }
    expect(nodes[30].boss).toBe("final");
  });

  it("done / here / resume states and world status", () => {
    const s = state({ lessons: { ...done(...ROADMAP.stages[0].lessons.map((l): [string, string] => [l.id, MON])), [id(8)]: { at: "idea" } } });
    const worlds = worldMap(s, lessons, id(6));
    expect(worlds[0]).toMatchObject({ status: "cleared", done: 5 });
    expect(worlds[1].status).toBe("current");
    expect(worlds[2].status).toBe("ahead");
    const w2 = worlds[1].nodes;
    expect(w2[0]).toMatchObject({ order: 6, here: true, status: "next" });
    expect(w2[2]).toMatchObject({ order: 8, here: false, status: "resume" });
    expect(worlds[0].nodes.every((n) => n.status === "done" && !n.here)).toBe(true);
  });

  it("next boss counts Lessons from the next one; 0 when the boss is next", () => {
    const worlds = worldMap(state(), lessons, lessons[0].id);
    const firstBoss = lessons.find((l) => l.kind !== "concept")!;
    expect(nextBoss(worlds, 1)).toMatchObject({ node: { order: firstBoss.order }, inLessons: firstBoss.order - 1 });
    expect(nextBoss(worlds, firstBoss.order)?.inLessons).toBe(0);
    expect(nextBoss(worlds, null)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { answerWarmup, nextWarmupDue, warmupDue, warmupList, warmupMinutes, warmupSession, WARMUP_MAX } from "../src/logic/warmup";
import { finishLesson } from "../src/logic/lesson";
import type { RecallCard, StateV2 } from "../src/logic/state";
import { LOAD_BALANCERS, lesson, lessons, state } from "./session";

const KEY = "load-balancers#l4-vs-l7";
const WRITTEN = [LOAD_BALANCERS];
const keys = (s: StateV2, today: string, written = WRITTEN) => warmupList(s, written, today).map((i) => i.key);

describe("answerWarmup (spec 6.2 worked example)", () => {
  it("walks the card through every row of the table", () => {
    const marked = state({
      lessons: {
        "load-balancers": {
          marks: { "two-jobs": "got", "l4-vs-l7": "missed", "lb-spof": "got", algorithms: "got" },
        },
      },
    });
    // Wed 11-18: missed in the Lesson, Finish.
    let s = finishLesson(marked, LOAD_BALANCERS, "2026-11-18")!;
    expect(s.recall[KEY]).toEqual({ box: 0, due: "2026-11-19" });
    expect(keys(s, "2026-11-18")).toEqual([]); // not due yet

    const steps: [string, "got" | "missed", RecallCard][] = [
      ["2026-11-19", "got", { box: 1, due: "2026-11-22", seen: "2026-11-19" }], // Thu
      ["2026-11-22", "missed", { box: 0, due: "2026-11-23", seen: "2026-11-22" }], // Sun: Sunday is not special
      ["2026-11-23", "got", { box: 1, due: "2026-11-26", seen: "2026-11-23" }], // Mon
      ["2026-11-26", "got", { box: 2, due: null, seen: "2026-11-26" }], // Thu: retired
    ];
    for (const [day, result, card] of steps) {
      expect(keys(s, day)).toEqual([KEY]);
      s = answerWarmup(s, KEY, result, day);
      expect(s.recall[KEY]).toEqual(card);
    }
    // Retired: never due again.
    expect(keys(s, "2027-06-01")).toEqual([]);
  });

  it("leaves the state unchanged for an unknown key", () => {
    const s = state();
    expect(answerWarmup(s, "nope#nope", "got", "2026-11-19")).toBe(s);
  });

  it("is not due between Thu 11-19 and Sun 11-22", () => {
    const s = state({ recall: { [KEY]: { box: 1, due: "2026-11-22", seen: "2026-11-19" } } });
    expect(keys(s, "2026-11-21")).toEqual([]);
    expect(keys(s, "2026-11-22")).toEqual([KEY]);
  });
});

// 8 Lessons with one question each, so each card has its own Lesson order.
const EIGHT = Array.from({ length: 8 }, (_, i) => lesson(`l${i + 1}`, i + 1, ["q"]));
const eightDue = (due: (i: number) => string): StateV2 =>
  state({ recall: Object.fromEntries(EIGHT.map((l, i) => [`${l.id}#q`, { box: 0 as const, due: due(i) }])) });

describe("warmupList (spec 6.2)", () => {
  it("cap example: 8 due Monday → 5 oldest; after 5 answers → []; Tuesday → the 3 left plus newly due", () => {
    // Due dates oldest first for l8..l1, so the 5 oldest are l8..l4.
    let s = eightDue((i) => `2026-11-0${9 - i}`); // l1 due 11-09 ... l8 due 11-02
    const mon = "2026-11-16";
    const first = keys(s, mon, EIGHT);
    expect(first).toEqual(["l8#q", "l7#q", "l6#q", "l5#q", "l4#q"]);
    for (const k of first) s = answerWarmup(s, k, "got", mon);
    expect(keys(s, mon, EIGHT)).toEqual([]); // Warm-up done

    // Tuesday: l3, l2, l1 still due (oldest first), plus a newly due card on another Lesson.
    const extra = lesson("extra", 9, ["a", "b", "c"]);
    s = {
      ...s,
      recall: {
        ...s.recall,
        "extra#a": { box: 0, due: "2026-11-17" },
        "extra#b": { box: 0, due: "2026-11-17" },
        "extra#c": { box: 0, due: "2026-11-17" },
      },
    };
    expect(keys(s, "2026-11-17", [...EIGHT, extra])).toEqual(["l3#q", "l2#q", "l1#q", "extra#a", "extra#b"]);
  });

  it("answers given today use up slots: 2 answered → 3 slots left", () => {
    let s = eightDue(() => "2026-11-10");
    s = answerWarmup(s, "l1#q", "missed", "2026-11-10");
    s = answerWarmup(s, "l2#q", "got", "2026-11-10");
    expect(keys(s, "2026-11-10", EIGHT)).toEqual(["l3#q", "l4#q", "l5#q"]);
  });

  it("excludes a card answered today; a missed one is back the next day", () => {
    const s = answerWarmup(eightDue(() => "2026-11-10"), "l1#q", "missed", "2026-11-10");
    expect(keys(s, "2026-11-10", EIGHT)).toEqual(["l2#q", "l3#q", "l4#q", "l5#q"]); // 4 slots left
    // 11-11: l2..l8 (due 11-10) are older than l1 (due 11-11), so l1 waits its turn.
    expect(keys(s, "2026-11-11", EIGHT)).toEqual(["l2#q", "l3#q", "l4#q", "l5#q", "l6#q"]);
    expect(keys({ ...s, recall: { "l1#q": s.recall["l1#q"] } }, "2026-11-11", EIGHT)).toEqual(["l1#q"]);
  });

  it("seen guards against stale data: a card seen today stays hidden even if due", () => {
    const s = state({ recall: { [KEY]: { box: 0, due: "2026-11-09", seen: "2026-11-10" } } });
    expect(keys(s, "2026-11-10")).toEqual([]);
  });

  it("sorts by due date, then Lesson order, then question position in the file", () => {
    const a = lesson("a", 2, ["x", "y", "z"]);
    const b = lesson("b", 1, ["p"]);
    const s = state({
      recall: {
        "a#z": { box: 0, due: "2026-11-10" },
        "a#x": { box: 1, due: "2026-11-10" },
        "a#y": { box: 0, due: "2026-11-09" },
        "b#p": { box: 0, due: "2026-11-10" },
      },
    });
    expect(keys(s, "2026-11-10", [a, b])).toEqual(["a#y", "b#p", "a#x", "a#z"]);
  });

  it("skipped questions stay due (skipping writes nothing) and come back the next day", () => {
    const s = eightDue((i) => (i < 2 ? "2026-11-09" : "2026-11-10"));
    expect(keys(s, "2026-11-10", EIGHT)).toEqual(["l1#q", "l2#q", "l3#q", "l4#q", "l5#q"]);
    // Skip today: nothing is written, so tomorrow the same oldest cards come first.
    expect(keys(s, "2026-11-11", EIGHT)).toEqual(["l1#q", "l2#q", "l3#q", "l4#q", "l5#q"]);
  });

  it("keeps but never shows cards whose Lesson or question no longer exists", () => {
    const s = state({
      recall: {
        "gone#q": { box: 0, due: "2026-11-09" },
        "load-balancers#removed": { box: 0, due: "2026-11-09" },
        [KEY]: { box: 0, due: "2026-11-09" },
      },
    });
    const list = warmupList(s, WRITTEN, "2026-11-10");
    expect(list.map((i) => i.key)).toEqual([KEY]);
    expect(list[0].lesson).toBe(LOAD_BALANCERS);
    expect(list[0].question).toEqual({ id: "l4-vs-l7" });
    expect(s.recall["gone#q"]).toBeDefined();
  });

  it("is empty when nothing is due", () => {
    expect(warmupList(state(), WRITTEN, "2026-11-10")).toEqual([]);
  });
});

describe("warmupDue and nextWarmupDue", () => {
  const many = lessons(8).map((l) => ({ ...l, recall: [{ id: "q" }] }));
  const card = (due: string | null, extra: Partial<RecallCard> = {}): RecallCard => ({ box: 0, due, ...extra }) as RecallCard;

  it("warmupDue is uncapped; warmupList stays capped", () => {
    const recall: StateV2["recall"] = {};
    for (const l of many) recall[`${l.id}#q`] = card("2026-11-10");
    const s = state({ recall });
    expect(warmupDue(s, many, "2026-11-10")).toHaveLength(8);
    expect(warmupList(s, many, "2026-11-10")).toHaveLength(5);
  });

  it("warmupDue still counts the questions left after 5 answers", () => {
    const recall: StateV2["recall"] = {};
    many.forEach((l, i) => (recall[`${l.id}#q`] = i < 5 ? card("2026-11-13", { seen: "2026-11-10" }) : card("2026-11-10")));
    const s = state({ recall });
    expect(warmupList(s, many, "2026-11-10")).toEqual([]);
    expect(warmupDue(s, many, "2026-11-10")).toHaveLength(3);
  });

  it("nextWarmupDue is the earliest later due; null when none", () => {
    const [a, b, c] = many;
    const s = state({
      recall: {
        [`${a.id}#q`]: card("2026-11-14"),
        [`${b.id}#q`]: card("2026-11-12", { seen: "2026-11-10" }),
        [`${c.id}#q`]: card(null, { box: 2 }),
        "gone#q": card("2026-11-11"),
      },
    });
    expect(nextWarmupDue(s, many, "2026-11-10")).toBe("2026-11-12");
    expect(nextWarmupDue(state(), many, "2026-11-10")).toBeNull();
    expect(nextWarmupDue(state({ recall: { [`${a.id}#q`]: card("2026-11-10") } }), many, "2026-11-10")).toBeNull();
  });
});

describe("warmupMinutes", () => {
  it("is ceil(n / 2)", () => {
    expect([0, 1, 2, 3, 4, 5].map(warmupMinutes)).toEqual([0, 1, 1, 2, 2, 3]);
  });
});

describe("answerWarmup stale-write guard", () => {
  const card = (due: string | null, extra: Partial<RecallCard> = {}): RecallCard => ({ box: 0, due, ...extra }) as RecallCard;

  it("ignores a card already answered today (other tab)", () => {
    const s = state({ recall: { [KEY]: card("2026-11-13", { seen: "2026-11-10" }) } });
    expect(answerWarmup(s, KEY, "got", "2026-11-10")).toBe(s);
  });

  it("ignores an answer once 5 are used today", () => {
    const recall: StateV2["recall"] = { [KEY]: card("2026-11-10", { box: 1 }) };
    for (let i = 0; i < WARMUP_MAX; i++) recall[`x#${i}`] = card("2026-11-13", { seen: "2026-11-10" });
    const s = state({ recall });
    expect(answerWarmup(s, KEY, "got", "2026-11-10")).toBe(s);
  });
});

describe("warmupSession", () => {
  const many = lessons(8).map((l) => ({ ...l, recall: [{ id: "q" }] }));
  const card = (due: string | null, extra: Partial<RecallCard> = {}): RecallCard => ({ box: 0, due, ...extra }) as RecallCard;
  const TODAY = "2026-11-10";
  const mk = (seen: number, due: number, retired = 0) => {
    const recall: StateV2["recall"] = {};
    many.forEach((l, i) => {
      const k = `${l.id}#q`;
      if (i < seen) recall[k] = card("2026-11-13", { seen: TODAY });
      else if (i < seen + retired) recall[k] = { box: 2, due: null, seen: TODAY };
      else if (i < seen + retired + due) recall[k] = card(TODAY);
    });
    return state({ recall });
  };
  const shape = (r: { items: unknown[]; answered: number; total: number }) => [r.items.length, r.answered, r.total];

  it("fresh, 8 due: 5 items, 0 answered, total 5", () => {
    expect(shape(warmupSession(mk(0, 8), many, TODAY))).toEqual([5, 0, 5]);
  });
  it("mid-session reload after 2 answers: 3 items, total 5", () => {
    expect(shape(warmupSession(mk(2, 6), many, TODAY))).toEqual([3, 2, 5]);
  });
  it("5 answered: no items, total 5", () => {
    expect(shape(warmupSession(mk(5, 3), many, TODAY))).toEqual([0, 5, 5]);
  });
  it("nothing due, nothing seen: total 0", () => {
    expect(shape(warmupSession(state(), many, TODAY))).toEqual([0, 0, 0]);
  });
  it("retired-today card counts as answered", () => {
    expect(shape(warmupSession(mk(1, 6, 1), many, TODAY))).toEqual([3, 2, 5]);
  });
  it("stale write: a second answer for the same card is ignored", () => {
    const s = mk(0, 8);
    const frozen = warmupSession(s, many, TODAY).items;
    const after = answerWarmup(s, frozen[0].key, "got", TODAY);
    expect(answerWarmup(after, frozen[0].key, "got", TODAY)).toBe(after);
    expect(warmupSession(after, many, TODAY).answered).toBe(1);
  });
});

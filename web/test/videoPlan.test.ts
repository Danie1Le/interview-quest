import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkVideos, readRoadmap } from "../src/content/load";
import { STEP_IDS, STEPS, type Step } from "../src/content/videos";
import { MAIN_STEPS, boardHref, finalStep, mainLink, nextStep, otherLinks, setStart, stepDates, tick, untick, videoPace, withStart } from "../src/logic/videoPlan";
import type { StateV2 } from "../src/logic/state";
import { state } from "./session";

/** The first `n` Steps ticked on `day`. */
const ticked = (n: number, day = "2026-11-13") => Object.fromEntries(STEPS.slice(0, n).map((s) => [s.id, day]));

const content = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../content");
const roadmap = readRoadmap(path.join(content, "roadmap.json"));
const rawVideos = () => JSON.parse(fs.readFileSync(path.join(content, "videos.json"), "utf8"));

describe("content/videos.json", () => {
  it("has the 40 Steps in beginner-first order, and passes the content check", () => {
    expect(STEPS).toHaveLength(40);
    expect(STEPS[0]).toMatchObject({ id: "how-to-prepare", kind: "watch", lessons: ["interview-approach"] });
    expect(STEPS[7]).toMatchObject({ id: "bitly-your-turn", kind: "your-turn", links: [] });
    expect(STEPS[10]).toMatchObject({ id: "twitter-your-turn", kind: "your-turn", lessons: ["twitter-timeline-search"] });
    expect(STEPS[12]).toMatchObject({ id: "news-feed-your-turn", kind: "your-turn" });
    expect(STEPS[14]).toMatchObject({ id: "scaling-reads", kind: "watch" });
    expect(STEPS[31]).toMatchObject({ id: "bitly-redo", kind: "redo", title: "Redo Bitly from memory, out loud, 40-minute timer" });
    expect(STEPS[33]).toMatchObject({ kind: "review", lessons: ["mock-interview"] });
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(40);
    expect(checkVideos(rawVideos(), roadmap)).toEqual([]);
  });

  it("tallies 28 watch, 9 your-turn, 2 redo and 1 review Steps", () => {
    const tally = (k: string) => STEPS.filter((s) => s.kind === k).length;
    expect(["watch", "your-turn", "redo", "review"].map(tally)).toEqual([28, 9, 2, 1]);
  });

  it("ends with the harder infrastructure designs as extras, each long mock split into two halves", () => {
    const extras = STEPS.slice(MAIN_STEPS.length);
    expect(extras.map((s) => s.id)).toEqual([
      "rate-limiter-your-turn",
      "rate-limiter-mock",
      "rate-limiter-mock-2",
      "top-k-your-turn",
      "top-k-mock",
      "top-k-mock-2",
    ]);
    expect(extras.every((s) => s.extra === true && s.title.startsWith("Extra: "))).toBe(true);
    expect(MAIN_STEPS.some((s) => s.extra || s.title.startsWith("Extra"))).toBe(false);
    expect(STEPS[35].title).toBe("Extra: Rate limiter mock, first half");
    expect(STEPS[36].links).toEqual(STEPS[35].links);
    expect(STEPS[39].links).toEqual(STEPS[38].links);
  });

  it("keeps every Step id of the 27-Step plan, so earlier ticks still count", () => {
    const old = [
      "how-to-prepare", "delivery-framework", "levels-and-estimation", "api-design", "data-modeling", "database-indexes",
      "caching", "bitly-your-turn", "bitly-mock-1", "bitly-mock-2", "scaling-reads", "sharding-consistent-hashing",
      "cap-theorem", "message-queues", "rest-graphql-grpc", "yelp-your-turn", "yelp-mock-1", "yelp-mock-2",
      "rate-limiter-your-turn", "rate-limiter-mock", "top-k-your-turn", "top-k-mock", "news-feed-your-turn",
      "news-feed-mock", "bitly-redo", "yelp-redo", "delivery-framework-review",
    ];
    expect(old.filter((id) => !STEP_IDS.has(id))).toEqual([]);
  });
});

describe("checkVideos", () => {
  const step = (patch: Record<string, unknown> = {}) => ({
    id: "caching",
    kind: "watch",
    title: "Caching",
    links: [{ label: "Video", url: "https://www.youtube.com/watch?v=1" }],
    lessons: ["where-to-cache"],
    ...patch,
  });

  it("rejects a file without a steps array", () => {
    expect(checkVideos({}, roadmap)).toEqual(["expected { steps: [...] }"]);
    expect(checkVideos([], roadmap)).toEqual(["expected { steps: [...] }"]);
  });

  it("extra is an optional boolean, and every extra comes after every main Step", () => {
    const steps = [step({ id: "a" }), step({ id: "b", extra: true }), step({ id: "c" }), step({ id: "d", extra: "yes" }), step({ id: "e", extra: true })];
    expect(checkVideos({ steps }, roadmap)).toEqual([
      'Step 3: main Step "c" comes after an extra Step',
      "Step 4: extra must be true or false",
      'Step 4: main Step "d" comes after an extra Step',
    ]);
    expect(checkVideos({ steps: [step({ id: "a", extra: false }), step({ id: "b", extra: true })] }, roadmap)).toEqual([]);
  });

  it("needs at least one main Step, since the final boss is the last one", () => {
    const msg = "needs at least one main Step (not an extra)";
    expect(checkVideos({ steps: [step({ id: "a", extra: true }), step({ id: "b", extra: true })] }, roadmap)).toEqual([msg]);
    expect(checkVideos({ steps: [] }, roadmap)).toEqual([msg]);
  });

  it("reports each bad Step by position", () => {
    const steps = [
      step(),
      step(), // duplicate id
      step({ id: "Bad Id" }),
      step({ id: "a", kind: "read" }),
      step({ id: "b", title: "" }),
      step({ id: "c", links: [{ label: "Video", url: "http://x" }] }),
      step({ id: "d", lessons: ["no-such-lesson"] }),
      step({ id: "e", kind: "your-turn" }), // board Step with links
      step({ id: "f", links: [] }), // video Step without links
    ];
    expect(checkVideos({ steps }, roadmap)).toEqual([
      'Step 2: duplicate id "caching"',
      'Step 3: id "Bad Id" is not kebab-case',
      'Step 4: kind "read" is not one of watch, your-turn, redo, review',
      "Step 5: title must be a non-empty string",
      "Step 6: links must be {label, url} with an https:// url",
      'Step 7: Lesson "no-such-lesson" is not in content/roadmap.json',
      "Step 8: a your-turn Step has no links",
      "Step 9: a watch Step needs at least one link",
    ]);
  });
});

describe("finalStep", () => {
  it("is the last main Step, not an extra", () => {
    expect(finalStep()).toBe(MAIN_STEPS[MAIN_STEPS.length - 1]);
    expect(finalStep().extra).toBeUndefined();
    expect(finalStep().id).toBe("delivery-framework-review");
  });
});

describe("stepDates", () => {
  it("Fri 2026-11-13 start: Step 3 on Mon 11-16, Step 40 on Tue 12-29, never a Sunday", () => {
    const d = stepDates("2026-11-13");
    expect(d).toHaveLength(40);
    expect(d.slice(0, 3)).toEqual(["2026-11-13", "2026-11-14", "2026-11-16"]);
    expect(d[39]).toBe("2026-12-29");
    expect(d).not.toContain("2026-11-15");
    expect(d).not.toContain("2026-11-22");
  });

  it("a Sunday start begins on the Monday", () => {
    const d = stepDates("2026-11-15");
    expect(d[0]).toBe("2026-11-16");
    expect(d[5]).toBe("2026-11-21");
    expect(d[6]).toBe("2026-11-23");
  });
});

describe("nextStep", () => {
  it("is Step 1 with none done, and the first unticked one when catching up", () => {
    expect(nextStep(state())).toBe(STEPS[0]);
    expect(nextStep(state({ videos: ticked(3) }))!.id).toBe("api-design");
    expect(nextStep(state({ videos: { "how-to-prepare": "2026-11-13", "levels-and-estimation": "2026-11-13" } }))!.id).toBe(
      "delivery-framework",
    );
  });

  it("is null with all done, and ignores ticks for unknown ids", () => {
    expect(nextStep(state({ videos: ticked(40) }))).toBeNull();
    expect(nextStep(state({ videos: { "not-a-step": "2026-11-13" } }))).toBe(STEPS[0]);
  });
});

describe("tick / untick", () => {
  it("tick records today; ticking again keeps the first day", () => {
    const s = tick(state(), "caching", "2026-11-19");
    expect(s.videos).toEqual({ caching: "2026-11-19" });
    expect(tick(s, "caching", "2026-11-20")).toBe(s);
  });

  it("untick removes the tick; unticking an unticked Step changes nothing", () => {
    const s = state({ videos: { caching: "2026-11-19", "api-design": "2026-11-18" } });
    expect(untick(s, "caching").videos).toEqual({ "api-design": "2026-11-18" });
    expect(untick(s, "cap-theorem")).toBe(s);
  });

  it("unknown ids change nothing", () => {
    const s = state();
    expect(tick(s, "not-a-step", "2026-11-19")).toBe(s);
    expect(untick(s, "not-a-step")).toBe(s);
  });
});

describe("videoPace (spec-v2 6.5)", () => {
  it("worked examples: start Mon 2026-01-05", () => {
    const start = "2026-01-05";
    const rows: [string, number, number, number][] = [
      // today, Steps done, Steps due, ahead
      ["2026-01-05", 0, 1, -1],
      ["2026-01-05", 1, 1, 0],
      ["2026-01-11", 6, 6, 0],
      ["2026-01-13", 6, 8, -2],
      ["2026-01-13", 9, 8, 1],
    ];
    for (const [today, n, due, ahead] of rows) {
      expect(videoPace(state({ start, videos: ticked(n, start) }), today)).toEqual({ due, ticked: n, ahead });
    }
  });

  it("a Sunday start: nothing due before the Monday", () => {
    expect(videoPace(state({ start: "2026-11-15" }), "2026-11-15").due).toBe(0);
    expect(videoPace(state({ start: "2026-11-15" }), "2026-11-16").due).toBe(1);
  });

  it("all done, and past the last date: only the main Steps are due", () => {
    const start = "2026-11-13";
    const main = MAIN_STEPS.length;
    expect(videoPace(state({ start, videos: ticked(main) }), stepDates(start)[main - 1])).toEqual({ due: main, ticked: main, ahead: 0 });
    expect(videoPace(state({ start, videos: ticked(20) }), "2027-01-10")).toEqual({ due: main, ticked: 20, ahead: 20 - main });
  });

  it("finishing every main Step on time is never behind once the extras' dates pass", () => {
    const start = "2026-11-13";
    const main = MAIN_STEPS.length;
    const lastExtraDay = stepDates(start)[STEPS.length - 1];
    expect(videoPace(state({ start, videos: ticked(main) }), lastExtraDay)).toEqual({ due: main, ticked: main, ahead: 0 });
  });

  it("an extra ticked does not count toward Pace", () => {
    const start = "2026-11-13";
    const main = MAIN_STEPS.length;
    const videos = { ...ticked(main - 1), [STEPS[main].id]: start };
    expect(videoPace(state({ start, videos }), stepDates(start)[main - 1])).toEqual({ due: main, ticked: main - 1, ahead: -1 });
  });

  it("start null: nothing due; unknown ids are not counted", () => {
    expect(videoPace(state({ videos: ticked(2) }), "2026-11-20")).toEqual({ due: 0, ticked: 2, ahead: 2 });
    expect(videoPace(state({ start: "2026-11-13", videos: { "not-a-step": "2026-11-13" } }), "2026-11-13")).toEqual({
      due: 1,
      ticked: 0,
      ahead: -1,
    });
  });
});

describe("withStart (the Start date rule)", () => {
  const same = (s: StateV2) => expect(withStart(s)).toBe(s);

  it("no ticked Step: an automatic date is dropped (null is today); one set by hand is kept", () => {
    same(state());
    expect(withStart(state({ start: "2026-11-13" })).start).toBeNull();
    same(state({ start: "2026-11-13", changed: { start: 5 } }));
  });

  it("the first ticked Step fixes it, on the earliest tick's day; a date already there is kept", () => {
    expect(withStart(state({ videos: { [STEPS[0].id]: "2026-11-18", [STEPS[1].id]: "2026-11-16" } })).start).toBe("2026-11-16");
    same(state({ start: "2026-11-02", videos: ticked(1) }));
  });
});

describe("setStart (Backup screen, spec 4.6)", () => {
  it("sets a real date and keeps the ticks; re-dates every Step", () => {
    const s = state({ start: "2026-11-30", videos: ticked(2) });
    const next = setStart(s, "2026-11-13", 5)!;
    expect(next).toMatchObject({ start: "2026-11-13", videos: ticked(2), changed: { start: 5 } });
    expect(stepDates(next.start!)[2]).toBe("2026-11-16");
  });

  it("refuses an invalid or empty date (null)", () => {
    const s = state({ start: "2026-11-30" });
    expect(setStart(s, "2026-02-30", 5)).toBeNull();
    expect(setStart(s, "", 5)).toBeNull();
  });

  it("the same date: an automatic one becomes set by hand; one set by hand already is the same state", () => {
    const next = setStart(state({ start: "2026-11-30", videos: ticked(1) }), "2026-11-30", 5)!;
    expect(next).toMatchObject({ start: "2026-11-30", changed: { start: 5 } });
    expect(setStart(next, "2026-11-30", 9)).toBe(next);
  });
});

describe("Board Steps", () => {
  it("your-turn and redo Steps have a Board at #/whiteboard/<step-id>; watch and review do not", () => {
    const byKind = (k: string) => STEPS.find((s) => s.kind === k)!;
    expect(boardHref(byKind("your-turn"))).toBe(`#/whiteboard/${byKind("your-turn").id}`);
    expect(boardHref(byKind("redo"))).toBe(`#/whiteboard/${byKind("redo").id}`);
    expect(boardHref(byKind("watch"))).toBeNull();
    expect(boardHref(byKind("review"))).toBeNull();
  });
});

describe("Step title link", () => {
  const v1 = { label: "Video", url: "https://example.com/1" };
  const v2 = { label: "Written breakdown", url: "https://example.com/2" };
  const fixture = (kind: Step["kind"], links: Step["links"]): Step => ({ id: "s", kind, title: "T", links, lessons: [] });

  it("a watch or review Step's title opens its first link in a new tab", () => {
    for (const kind of ["watch", "review"] as const)
      expect(mainLink(fixture(kind, [v1, v2]))).toEqual({ href: v1.url, external: true });
  });
  it("a Board Step's title opens its Board", () => {
    const s = fixture("your-turn", []);
    expect(mainLink(s)).toEqual({ href: boardHref(s), external: false });
  });
  it("a Step with no link and no Board has no title link", () => {
    expect(mainLink(fixture("watch", []))).toBeNull();
  });
  it("otherLinks drops the title's link, keeps a second one, and is empty with none", () => {
    expect(otherLinks(fixture("watch", [v1]))).toEqual([]);
    expect(otherLinks(fixture("watch", [v1, v2]))).toEqual([v2]);
    expect(otherLinks(fixture("watch", []))).toEqual([]);
    expect(otherLinks(fixture("redo", []))).toEqual([]);
  });
  it("a Board Step keeps all its links, since the title carries the Board", () => {
    expect(otherLinks(fixture("redo", [v1]))).toEqual([v1]);
  });
});

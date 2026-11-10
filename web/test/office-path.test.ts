import { describe, expect, it } from "vitest";
import {
  EDGES,
  OBSTACLES,
  STATIONS,
  STATION_IDS,
  TROPHY_SLOTS,
  decorFor,
  faceOf,
  nodePoint,
  pathLength,
  planWalk,
  replan,
  pointAlong,
  route,
  segmentHitsRect,
  statusText,
  trophyCount,
  walkSpeed,
} from "../src/office/path";

const pairs = STATION_IDS.flatMap((a) => STATION_IDS.map((b) => [a, b] as const));

describe("office routes", () => {
  it("routes between every pair of stations along edges only", () => {
    const isEdge = (a: string, b: string) => EDGES.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    for (const [a, b] of pairs) {
      const r = route(a, b);
      expect(r[0]).toBe(a);
      expect(r.at(-1)).toBe(b);
      for (let i = 1; i < r.length; i++) expect(isEdge(r[i - 1], r[i])).toBe(true);
    }
  });

  it("stays put when already there", () => {
    expect(route("lesson", "lesson")).toEqual(["lesson"]);
  });

  it("goes round the desk, not through it", () => {
    expect(route("neetcode", "lesson")).toEqual(["neetcode", "west", "centre", "lesson"]);
  });

  it("never walks through furniture", () => {
    for (const [a, b] of EDGES) {
      for (const r of OBSTACLES) {
        expect(segmentHitsRect(nodePoint(a), nodePoint(b), r), `${a}-${b} crosses ${r.what}`).toBe(false);
      }
    }
  });

  it("detects a segment crossing a rectangle", () => {
    const r = { what: "box", x0: 0, z0: 0, x1: 1, z1: 1 };
    expect(segmentHitsRect({ x: -1, z: 0.5 }, { x: 2, z: 0.5 }, r)).toBe(true);
    expect(segmentHitsRect({ x: -1, z: 2 }, { x: 2, z: 2 }, r)).toBe(false);
    expect(segmentHitsRect({ x: 0.5, z: 0.5 }, { x: 0.6, z: 0.6 }, r)).toBe(true);
  });

  it("faces the back wall at the desk and the left wall at the cork board", () => {
    expect(Math.abs(faceOf("neetcode"))).toBeGreaterThan(Math.PI * 0.85);
    expect(faceOf("warmup")).toBeCloseTo(-Math.PI / 2, 0);
  });

  it("turns round on the spot when retargeted back the way it came", () => {
    const first = planWalk("neetcode", "trophies"); // neetcode, west, centre, east, trophies
    const d = pathLength(first.points.slice(0, 2)) + 0.5; // half a unit past west, heading to centre
    const back = replan(first, d, "neetcode");
    expect(back.nodes).toEqual(["west", "neetcode"]);
    expect(back.points[0]).toEqual(pointAlong(first.points, d).pos);
    // and again mid-way back: the node behind is now centre
    const again = replan(back, 0.2, "trophies");
    expect(again.nodes).toEqual(["centre", "east", "trophies"]);
  });

  it("keeps going when the new target is ahead", () => {
    const first = planWalk("neetcode", "trophies");
    const d = pathLength(first.points.slice(0, 2)) + 0.5;
    expect(replan(first, d, "lesson").nodes).toEqual(["centre", "lesson"]);
  });

  it("re-plans mid-walk from the current position", () => {
    const w = planWalk({ pos: { x: 0, z: -1 }, next: "centre" }, "trophies");
    expect(w.nodes).toEqual(["centre", "east", "trophies"]);
    expect(w.points[0]).toEqual({ x: 0, z: -1 });
    expect(w.points.at(-1)).toEqual(STATIONS.trophies.spot);
  });
});

describe("pointAlong", () => {
  const pts = [
    { x: 0, z: 0 },
    { x: 3, z: 0 },
    { x: 3, z: 4 },
  ];

  it("measures the path", () => {
    expect(pathLength(pts)).toBe(7);
  });

  it("interpolates and reports heading and segment", () => {
    const a = pointAlong(pts, 1.5);
    expect(a.pos).toEqual({ x: 1.5, z: 0 });
    expect(a.heading).toBeCloseTo(Math.PI / 2);
    expect(a.segment).toBe(0);
    const b = pointAlong(pts, 5);
    expect(b.pos).toEqual({ x: 3, z: 2 });
    expect(b.heading).toBeCloseTo(0);
    expect(b.segment).toBe(1);
  });

  it("clamps to the ends", () => {
    expect(pointAlong(pts, -1).pos).toEqual({ x: 0, z: 0 });
    expect(pointAlong(pts, 99).pos).toEqual({ x: 3, z: 4 });
  });

  it("keeps every walk short", () => {
    for (const [a, b] of pairs) {
      const len = pathLength(planWalk(a, b).points);
      expect(len / walkSpeed(len)).toBeLessThanOrEqual(2.2);
    }
  });
});

describe("status text", () => {
  it("says what the character is doing", () => {
    expect(statusText({ walkingTo: null, at: "neetcode" })).toBe("Working on NeetCode");
    expect(statusText({ walkingTo: null, at: "lesson" })).toBe("At the whiteboard — system design");
    expect(statusText({ walkingTo: null, at: "warmup" })).toBe("Reviewing flashcards");
    expect(statusText({ walkingTo: null, at: "trophies" })).toBe("Admiring the trophy shelf");
    expect(statusText({ walkingTo: null, at: null })).toBe("Taking a break");
  });

  it("walking wins over the current station", () => {
    expect(statusText({ walkingTo: "lesson", at: "neetcode" })).toBe("Walking to the whiteboard…");
  });
});

describe("growth", () => {
  it("starts bare and adds decor by level", () => {
    expect([...decorFor(1)]).toEqual([]);
    expect(decorFor(3).has("plant")).toBe(true);
    expect(decorFor(4).has("monitor2")).toBe(false);
    expect(decorFor(5).has("monitor2")).toBe(true);
    expect([...decorFor(7)]).toEqual(expect.arrayContaining(["poster", "window", "lamp"]));
    expect(decorFor(9).has("bookshelf")).toBe(true);
    expect(decorFor(99).size).toBe(decorFor(9).size);
  });

  it("caps trophies at the shelf size", () => {
    expect(trophyCount(0)).toBe(0);
    expect(trophyCount(2.7)).toBe(2);
    expect(trophyCount(-3)).toBe(0);
    expect(trophyCount(NaN)).toBe(0);
    expect(trophyCount(100)).toBe(TROPHY_SLOTS);
  });
});

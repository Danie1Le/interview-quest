// Pure layout and walking logic for the 3D office (issue #58). No three.js here,
// so it is unit-tested in node and shared by the scene and the HTML station list.

export type StationId = "warmup" | "neetcode" | "lesson" | "trophies";
/** Button and Tab order under the canvas (the daily order, then the shelf). */
export const STATION_IDS: readonly StationId[] = ["warmup", "neetcode", "lesson", "trophies"];

/** Floor point: x to the right, z towards the camera. The room spans x -5..5, z -4..3.4. */
export type Pt = { x: number; z: number };

export type Station = {
  id: StationId;
  /** HTML button text. */
  label: string;
  /** Where the character stands while at this station, a little to the side so the camera sees past it. */
  spot: Pt;
  /** What the character looks at while there. */
  look: Pt;
};

export const STATIONS: Record<StationId, Station> = {
  neetcode: { id: "neetcode", label: "NeetCode desk", spot: { x: -2.6, z: -2.1 }, look: { x: -3, z: -3.5 } },
  lesson: { id: "lesson", label: "Whiteboard: system design", spot: { x: -0.1, z: -2.7 }, look: { x: 0.9, z: -4 } },
  warmup: { id: "warmup", label: "Flashcard corner: warm-up", spot: { x: -3.5, z: 0.7 }, look: { x: -5, z: 0.6 } },
  trophies: { id: "trophies", label: "Trophy shelf", spot: { x: 2.4, z: -2.3 }, look: { x: 3.6, z: -3.7 } },
};

/** Heading (radians about y, 0 = facing +z, towards the camera) from a to b. */
export function headingTo(a: Pt, b: Pt): number {
  return Math.atan2(b.x - a.x, b.z - a.z);
}

/** Heading while standing at a station. */
export function faceOf(id: StationId): number {
  return headingTo(STATIONS[id].spot, STATIONS[id].look);
}

/** Aisle waypoints between the stations, clear of all furniture. */
const AISLE = {
  west: { x: -2.2, z: -0.6 },
  centre: { x: 0.9, z: -1.1 },
  east: { x: 3.2, z: -1.1 },
} satisfies Record<string, Pt>;

export type NodeId = StationId | keyof typeof AISLE;

/** Where the character waits when no station is active. */
export const IDLE_NODE: NodeId = "centre";

export function nodePoint(id: NodeId): Pt {
  return id in AISLE ? AISLE[id as keyof typeof AISLE] : STATIONS[id as StationId].spot;
}

/** Undirected walkable edges. A tree, so every route is the unique path between two nodes. */
export const EDGES: readonly [NodeId, NodeId][] = [
  ["neetcode", "west"],
  ["warmup", "west"],
  ["west", "centre"],
  ["lesson", "centre"],
  ["centre", "east"],
  ["trophies", "east"],
];

/** Furniture footprints (axis-aligned) that walks must not cross. */
export type Rect = { x0: number; z0: number; x1: number; z1: number; what: string };
export const OBSTACLES: readonly Rect[] = [
  { what: "desk", x0: -4.3, z0: -3.9, x1: -1.7, z1: -2.75 },
  { what: "whiteboard", x0: -0.4, z0: -4, x1: 2.2, z1: -3.6 },
  { what: "trophy shelf", x0: 2.7, z0: -4, x1: 4.5, z1: -3.3 },
  { what: "armchair", x0: -4.8, z0: 1.5, x1: -3.6, z1: 2.7 },
  { what: "cork board", x0: -5, z0: -0.3, x1: -4.8, z1: 1.5 },
  { what: "plant", x0: 4.3, z0: -4, x1: 5, z1: -3.3 },
  { what: "bookshelf", x0: -5, z0: -2.5, x1: -4.4, z1: -0.7 },
  { what: "floor lamp", x0: -4.8, z0: 2.75, x1: -4.2, z1: 3.25 },
];

function neighbours(id: NodeId): NodeId[] {
  return EDGES.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
}

/** Node ids from `from` to `to`, both included (breadth-first search over EDGES). */
export function route(from: NodeId, to: NodeId): NodeId[] {
  const prev = new Map<NodeId, NodeId | null>([[from, null]]);
  const queue: NodeId[] = [from];
  while (queue.length) {
    const n = queue.shift()!;
    if (n === to) break;
    for (const m of neighbours(n)) {
      if (!prev.has(m)) {
        prev.set(m, n);
        queue.push(m);
      }
    }
  }
  const out: NodeId[] = [];
  for (let n: NodeId | null | undefined = to; n != null; n = prev.get(n)) out.unshift(n);
  return out[0] === from ? out : [from];
}

/** `points` may lead with a mid-walk position (no node); `behind` is then the node that position came from. */
export type Walk = { nodes: NodeId[]; points: Pt[]; behind?: NodeId };

/**
 * A walk to `to`. `from` is a node, or (mid-walk) the current position, the
 * node ahead on the current edge and the node behind it.
 */
export function planWalk(from: NodeId | { pos: Pt; next: NodeId; behind?: NodeId }, to: StationId): Walk {
  if (typeof from === "string") {
    const nodes = route(from, to);
    return { nodes, points: nodes.map(nodePoint) };
  }
  const nodes = route(from.next, to);
  return { nodes, points: [from.pos, ...nodes.map(nodePoint)], behind: from.behind };
}

/**
 * Re-plan a walk `d` units in, towards `to`. If the new route runs back along
 * the current edge, the character turns round on the spot instead of first
 * walking on to the node ahead. Either way it stays on the current edge, so
 * it never cuts through furniture.
 */
export function replan(walk: Walk, d: number, to: StationId): Walk {
  const { pos, segment } = pointAlong(walk.points, d);
  const offset = walk.points.length - walk.nodes.length; // 1 when points lead with a mid-walk position
  const next = walk.nodes[Math.max(0, segment + 1 - offset)];
  const behind = segment - offset >= 0 ? walk.nodes[segment - offset] : walk.behind;
  if (behind && behind !== next && route(next, to)[1] === behind) return planWalk({ pos, next: behind, behind: next }, to);
  return planWalk({ pos, next, behind }, to);
}

export function pathLength(points: readonly Pt[]): number {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return d;
}

/** Position, heading and segment index `d` units along the path (clamped to its ends). */
export function pointAlong(points: readonly Pt[], d: number): { pos: Pt; heading: number; segment: number } {
  let left = Math.max(0, d);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const heading = headingTo(a, b);
    if (left <= len || i === points.length - 1) {
      const t = len === 0 ? 1 : Math.min(1, left / len);
      return { pos: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, heading, segment: i - 1 };
    }
    left -= len;
  }
  return { pos: points[0], heading: 0, segment: 0 };
}

/** Walking speed in units/second: a steady stroll, sped up so no walk takes over 2.2 s. */
export function walkSpeed(length: number): number {
  return Math.max(2.6, length / 2.2);
}

/** True when segment a-b crosses (or touches) rectangle r. Liang-Barsky clipping. */
export function segmentHitsRect(a: Pt, b: Pt, r: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const edges: [number, number][] = [
    [-dx, a.x - r.x0],
    [dx, r.x1 - a.x],
    [-dz, a.z - r.z0],
    [dz, r.z1 - a.z],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
  }
  return true;
}

export type Activity = { walkingTo: StationId | null; at: StationId | null };

const DOING: Record<StationId, string> = {
  neetcode: "Working on NeetCode",
  lesson: "At the whiteboard — system design",
  warmup: "Reviewing flashcards",
  trophies: "Admiring the trophy shelf",
};

const PLACE: Record<StationId, string> = {
  neetcode: "the NeetCode desk",
  lesson: "the whiteboard",
  warmup: "the flashcard corner",
  trophies: "the trophy shelf",
};

/** The status line under the scene. */
export function statusText({ walkingTo, at }: Activity): string {
  if (walkingTo) return `Walking to ${PLACE[walkingTo]}…`;
  return at ? DOING[at] : "Taking a break";
}

/** Office extras unlocked by level; the room grows as you do. */
export type DecorId = "mug" | "plant" | "monitor2" | "poster" | "window" | "lamp" | "rug" | "bookshelf";
export const DECOR_LEVEL: Record<DecorId, number> = {
  mug: 2,
  plant: 3,
  monitor2: 5,
  poster: 7,
  window: 7,
  lamp: 7,
  rug: 9,
  bookshelf: 9,
};

export function decorFor(level: number): Set<DecorId> {
  return new Set((Object.keys(DECOR_LEVEL) as DecorId[]).filter((d) => level >= DECOR_LEVEL[d]));
}

/** Plinths on the trophy shelf. */
export const TROPHY_SLOTS = 6;

/** Gold cups shown: one per badge, up to the shelf's plinths. */
export function trophyCount(badges: number): number {
  return Math.max(0, Math.min(TROPHY_SLOTS, Math.floor(Number.isFinite(badges) ? badges : 0)));
}

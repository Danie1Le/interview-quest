// Whiteboard shape model: shapes, a reducer with undo/redo, hit testing, and
// validated storage under BOARDS_KEY. No React and no DOM, so it is unit-tested.
import { ID_RE } from "../content/types";
import { STORAGE_KEY, isPlainObject } from "./state";
import { readKey, removeKey, writeKey, type StorageLike } from "./storage";

export type Point = [number, number];
/** Shapes drawn by dragging out a box. */
export type BoxKind = "rect" | "diamond" | "ellipse";
/** Shapes drawn as points: arrow and line have exactly two, pen has one or more. */
export type PathKind = "arrow" | "line" | "pen";

/** Stroke colours; `ink` is the theme's text colour and the default, so it is never stored. */
export const COLORS = ["ink", "red", "green", "blue", "orange"] as const;
export type StrokeColor = (typeof COLORS)[number];

/** `color` absent means ink. `fill` (boxes only) is a light tint of the stroke colour. */
export type Shape =
  | { id: string; kind: BoxKind; x: number; y: number; w: number; h: number; color?: StrokeColor; fill?: true }
  | { id: string; kind: PathKind; points: Point[]; color?: StrokeColor }
  | { id: string; kind: "text"; x: number; y: number; text: string; color?: StrokeColor };
export type BoxShape = Extract<Shape, { kind: BoxKind }>;

export const isBox = (s: Shape): s is BoxShape => s.kind === "rect" || s.kind === "diamond" || s.kind === "ellipse";

export type Action =
  | { type: "add"; shape: Shape }
  /** Replace the shape with the same id, e.g. after editing its text. */
  | { type: "set"; shape: Shape }
  | { type: "move"; ids: string[]; dx: number; dy: number }
  | { type: "delete"; ids: string[] }
  | { type: "clear" }
  /** Set colour and/or fill on the given shapes; fill applies to boxes only. */
  | { type: "style"; ids: string[]; color?: StrokeColor; fill?: boolean };

/** Undo steps kept in memory. History is never saved. */
export const MAX_UNDO = 100;
/** Storage caps, so boards stay small next to the progress state. */
export const MAX_SHAPES = 400;
export const MAX_POINTS = 400;
export const MAX_TEXT = 1000;
/** Coordinates beyond this are treated as corrupt. */
const MAX_COORD = 1_000_000;

/** Apply one action. Returns the same array when nothing changes, so no-ops add no undo step. */
export function reduce(shapes: Shape[], a: Action): Shape[] {
  switch (a.type) {
    case "add":
      return shapes.length >= MAX_SHAPES ? shapes : [...shapes, a.shape];
    case "set":
      return shapes.some((s) => s.id === a.shape.id) ? shapes.map((s) => (s.id === a.shape.id ? a.shape : s)) : shapes;
    case "move": {
      if ((a.dx === 0 && a.dy === 0) || !shapes.some((s) => a.ids.includes(s.id))) return shapes;
      return shapes.map((s) => (a.ids.includes(s.id) ? moved(s, a.dx, a.dy) : s));
    }
    case "delete": {
      const kept = shapes.filter((s) => !a.ids.includes(s.id));
      return kept.length === shapes.length ? shapes : kept;
    }
    case "clear":
      return shapes.length === 0 ? shapes : [];
    case "style": {
      const next = shapes.map((s) => (a.ids.includes(s.id) ? styled(s, a.color, a.fill) : s));
      return next.some((s, i) => s !== shapes[i]) ? next : shapes;
    }
  }
}

/** `s` with the given colour and fill; `s` itself when nothing changes. */
function styled(s: Shape, color: StrokeColor | undefined, fill: boolean | undefined): Shape {
  const out = { ...s };
  if (color !== undefined) {
    if (color === "ink") delete out.color;
    else out.color = color;
  }
  if (fill !== undefined && isBox(out)) {
    if (fill) out.fill = true;
    else delete out.fill;
  }
  const sameFill = !isBox(out) || !isBox(s) || out.fill === s.fill;
  return out.color === s.color && sameFill ? s : out;
}

export type Handle = "nw" | "ne" | "sw" | "se" | "start" | "end";

/** Resize handles: a box's four corners, a line or arrow's two ends. Pen and text have none. */
export function handles(s: Shape): { name: Handle; at: Point }[] {
  if (s.kind === "arrow" || s.kind === "line") {
    return [
      { name: "start", at: s.points[0] },
      { name: "end", at: s.points[1] },
    ];
  }
  if (!isBox(s)) return [];
  const { x, y, w, h } = s;
  return [
    { name: "nw", at: [x, y] },
    { name: "ne", at: [x + w, y] },
    { name: "sw", at: [x, y + h] },
    { name: "se", at: [x + w, y + h] },
  ];
}

/** The handle of `s` under `p`, or null. */
export function handleAt(s: Shape, p: Point, tol = 8): Handle | null {
  return handles(s).find(({ at }) => Math.abs(at[0] - p[0]) <= tol && Math.abs(at[1] - p[1]) <= tol)?.name ?? null;
}

/** `s` with `handle` dragged to `p`. A corner keeps the opposite corner fixed, so it can flip past it. */
export function resize(s: Shape, handle: Handle, p: Point): Shape {
  if (handle === "start" || handle === "end") {
    if (s.kind !== "arrow" && s.kind !== "line") return s;
    return { ...s, points: handle === "start" ? [p, s.points[1]] : [s.points[0], p] };
  }
  if (!isBox(s)) return s;
  const fx = handle.includes("w") ? s.x + s.w : s.x;
  const fy = handle.includes("n") ? s.y + s.h : s.y;
  return { ...s, x: Math.min(fx, p[0]), y: Math.min(fy, p[1]), w: Math.abs(p[0] - fx), h: Math.abs(p[1] - fy) };
}

function moved(s: Shape, dx: number, dy: number): Shape {
  return "points" in s ? { ...s, points: s.points.map(([x, y]) => [x + dx, y + dy]) } : { ...s, x: s.x + dx, y: s.y + dy };
}

/**
 * `theirs` with the edits `mine` made since `base` on top: shapes added or changed in `mine` win,
 * shapes deleted from it go. A shape counts as edited when it is not the same object as in `base`.
 * Used when Sync or another tab saved an open Board, so unsaved strokes are kept.
 */
export function rebase(base: Shape[], mine: Shape[], theirs: Shape[]): Shape[] {
  if (mine === base) return theirs;
  if (theirs === base) return mine;
  const was = new Map(base.map((s) => [s.id, s]));
  const now = new Map(mine.map((s) => [s.id, s]));
  const edited = (id: string) => was.get(id) !== now.get(id);
  const out = theirs.filter((s) => !edited(s.id) || now.has(s.id)).map((s) => (edited(s.id) ? now.get(s.id)! : s));
  const ids = new Set(out.map((s) => s.id));
  return [...out, ...mine.filter((s) => edited(s.id) && !ids.has(s.id))];
}

export interface History {
  past: Shape[][];
  present: Shape[];
  future: Shape[][];
}

export function history(shapes: Shape[]): History {
  return { past: [], present: shapes, future: [] };
}

/** Apply an action as one undo step. A no-op returns `h` unchanged. */
export function commit(h: History, a: Action): History {
  const present = reduce(h.present, a);
  if (present === h.present) return h;
  return { past: [...h.past, h.present].slice(-MAX_UNDO), present, future: [] };
}

export function undo(h: History): History {
  if (h.past.length === 0) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo(h: History): History {
  if (h.future.length === 0) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

/** Text size in board pixels; bounds estimate text width from it, so the screen draws with the same values. */
export const FONT_SIZE = 20;
export const LINE_HEIGHT = 1.25;
const CHAR_WIDTH = 0.6 * FONT_SIZE;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The axis-aligned box around a shape. Text width is an estimate from its longest line. */
export function bounds(s: Shape): Box {
  if (s.kind === "text") {
    const lines = s.text.split("\n");
    return { x: s.x, y: s.y, w: Math.max(...lines.map((l) => l.length)) * CHAR_WIDTH, h: lines.length * FONT_SIZE * LINE_HEIGHT };
  }
  if ("points" in s) {
    const xs = s.points.map((p) => p[0]);
    const ys = s.points.map((p) => p[1]);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  return { x: s.x, y: s.y, w: s.w, h: s.h };
}

function distToSegment([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const nearPath = (p: Point, pts: Point[], tol: number) =>
  pts.length === 1 ? distToSegment(p, pts[0], pts[0]) <= tol : pts.slice(1).some((b, i) => distToSegment(p, pts[i], b) <= tol);

const inside = ([px, py]: Point, b: Box) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;

/**
 * True when `p` is on the shape's stroke (within `tol`), as shapes have no fill.
 * Text hits anywhere in its box.
 */
export function hitTest(s: Shape, p: Point, tol = 6): boolean {
  switch (s.kind) {
    case "text":
      return inside(p, bounds(s));
    case "arrow":
    case "line":
    case "pen":
      return nearPath(p, s.points, tol);
    case "rect": {
      const { x, y, w, h } = s;
      return nearPath(p, [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], tol);
    }
    case "diamond": {
      const { x, y, w, h } = s;
      return nearPath(p, [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2], [x + w / 2, y]], tol);
    }
    case "ellipse": {
      const rx = s.w / 2;
      const ry = s.h / 2;
      if (rx === 0 || ry === 0) return nearPath(p, [[s.x, s.y], [s.x + s.w, s.y + s.h]], tol);
      const d = Math.hypot((p[0] - s.x - rx) / rx, (p[1] - s.y - ry) / ry);
      return Math.abs(d - 1) * Math.min(rx, ry) <= tol;
    }
  }
}

/**
 * The shape under `p`: the topmost one whose stroke is hit, else the smallest box shape
 * around `p`, so clicking inside a box selects it without stealing clicks from boxes inside it.
 */
export function shapeAt(shapes: Shape[], p: Point, tol = 6): Shape | undefined {
  const top = shapes.findLast((s) => hitTest(s, p, tol));
  if (top) return top;
  const area = (s: Shape) => s.kind === "text" || "points" in s ? Infinity : s.w * s.h;
  return shapes
    .filter((s) => area(s) < Infinity && inside(p, bounds(s)))
    .sort((a, b) => area(a) - area(b))[0];
}

/** Ids of the shapes wholly inside `box`; `box` may have a negative size (dragged up or left). */
export function shapesInBox(shapes: Shape[], box: Box): string[] {
  const b = { x: Math.min(box.x, box.x + box.w), y: Math.min(box.y, box.y + box.h), w: Math.abs(box.w), h: Math.abs(box.h) };
  return shapes
    .filter((s) => {
      const r = bounds(s);
      return inside([r.x, r.y], b) && inside([r.x + r.w, r.y + r.h], b);
    })
    .map((s) => s.id);
}

/** The one board not tied to a Step, opened from the top bar. */
export const FREE_BOARD = "free";

/** Every saved board, keyed by board id: `free` or a Step id. */
export type Boards = Record<string, Shape[]>;

/** localStorage key for all boards, kept apart from the progress state so it stays small. */
export const BOARDS_KEY = "interview-quest-v2-boards";

const KINDS = new Set(["rect", "diamond", "ellipse", "arrow", "line", "pen", "text"]);

/** A finite coordinate rounded to a whole pixel, or null. */
function coord(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= MAX_COORD ? Math.round(v) : null;
}

function point(v: unknown): Point | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const x = coord(v[0]);
  const y = coord(v[1]);
  return x === null || y === null ? null : [x, y];
}

/** Valid colour and fill from `raw` onto `s`; anything else falls back to ink and no fill. */
function withStyle(s: Shape, raw: Record<string, unknown>): Shape {
  const color = (COLORS as readonly unknown[]).includes(raw.color) && raw.color !== "ink" ? (raw.color as StrokeColor) : undefined;
  return styled(s, color, raw.fill === true);
}

function validateShape(raw: unknown): Shape | null {
  if (!isPlainObject(raw)) return null;
  const s = validateGeometry(raw);
  return s && withStyle(s, raw);
}

function validateGeometry(raw: Record<string, unknown>): Shape | null {
  if (typeof raw.id !== "string" || raw.id === "" || raw.id.length > 40) return null;
  const { id, kind } = raw;
  if (typeof kind !== "string" || !KINDS.has(kind)) return null;
  if (kind === "text") {
    const x = coord(raw.x);
    const y = coord(raw.y);
    if (x === null || y === null || typeof raw.text !== "string" || raw.text.trim() === "") return null;
    return { id, kind, x, y, text: raw.text.slice(0, MAX_TEXT) };
  }
  if (kind === "arrow" || kind === "line" || kind === "pen") {
    if (!Array.isArray(raw.points)) return null;
    const points = raw.points.slice(0, MAX_POINTS).map(point);
    if (points.some((p) => p === null)) return null;
    if (kind === "pen" ? points.length === 0 : points.length !== 2) return null;
    return { id, kind, points: points as Point[] };
  }
  const [x, y, w, h] = [raw.x, raw.y, raw.w, raw.h].map(coord);
  if (x === null || y === null || w === null || h === null || w < 0 || h < 0) return null;
  return { id, kind: kind as BoxKind, x, y, w, h };
}

/** Untrusted board data to shapes: invalid shapes and repeated ids are dropped, then the caps apply. */
export function validateShapes(raw: unknown): Shape[] {
  if (!Array.isArray(raw)) return [];
  const out: Shape[] = [];
  const ids = new Set<string>();
  for (const r of raw) {
    const s = validateShape(r);
    if (!s || ids.has(s.id)) continue;
    ids.add(s.id);
    out.push(s);
    if (out.length === MAX_SHAPES) break;
  }
  return out;
}

/** Untrusted boards (storage or a backup file): kebab-case ids only; empty boards are dropped. */
export function validateBoards(raw: unknown): Boards {
  const out: Boards = {};
  if (!isPlainObject(raw)) return out;
  for (const [id, v] of Object.entries(raw)) {
    const shapes = ID_RE.test(id) ? validateShapes(v) : [];
    if (shapes.length > 0) out[id] = shapes;
  }
  return out;
}

/**
 * Saved boards; null when storage is blocked. Missing or corrupt data reads as no boards.
 * Not `readKey`: that returns null for both missing and blocked, and only blocked must stop a write.
 */
function readBoards(storage: StorageLike | null): Boards | null {
  let text: string | null | undefined;
  try {
    text = storage?.getItem(BOARDS_KEY);
  } catch {
    return null;
  }
  try {
    return text ? validateBoards(JSON.parse(text)) : {};
  } catch {
    return {};
  }
}

/** Saved boards; empty when storage is missing, blocked or unreadable. */
export function loadBoards(storage: StorageLike | null): Boards {
  return readBoards(storage) ?? {};
}

/**
 * Read the boards, apply `change`, write them back. False when the write failed or the
 * boards could not be read, so boards that may exist are never overwritten blind.
 */
function updateBoards(storage: StorageLike | null, change: (boards: Boards) => void): boolean {
  const boards = readBoards(storage);
  if (!boards) return false;
  change(boards);
  return writeKey(storage, BOARDS_KEY, JSON.stringify(boards));
}

const boardOf = (boards: Boards, id: string) => (Object.hasOwn(boards, id) ? boards[id] : []);

/** The saved shapes of Board `id`; empty when it has none. */
export function loadBoard(storage: StorageLike | null, id: string): Shape[] {
  return boardOf(loadBoards(storage), id);
}

/**
 * What storage holds for Board `id`; `base` itself when that is the same drawing, or when storage was cleared or cannot be read.
 * Both sides are compared as `validateShapes` writes them: a shape loaded from storage can have its keys in another order.
 */
export function storedBoard(storage: StorageLike | null, id: string, base: Shape[]): Shape[] {
  const boards = readBoards(storage);
  // No Boards and no progress: the site's data was cleared, so keep the canvas. A Reset always leaves saved progress.
  const cleared = readKey(storage, BOARDS_KEY) === null && readKey(storage, STORAGE_KEY) === null;
  if (!boards || cleared) return base;
  const theirs = boardOf(boards, id);
  return JSON.stringify(theirs) === JSON.stringify(validateShapes(base)) ? base : theirs;
}

/**
 * Save an open Board. `base` is what storage held when the editor last loaded or saved, `mine` its shapes now.
 * When Sync or another tab saved the Board since, `mine`'s edits go on top of the stored copy (`rebase`), so an
 * old canvas never overwrites it. It looks at the stored copy itself, because the `storage` event of another tab's
 * save can still be on its way. `save` writes; returns the shapes it was given and what storage holds now.
 */
export function saveWithRebase(
  storage: StorageLike | null,
  id: string,
  base: Shape[],
  mine: Shape[],
  save: (shapes: Shape[]) => boolean,
): { shapes: Shape[]; saved: boolean; stored: Shape[] } {
  const theirs = storedBoard(storage, id, base);
  const shapes = rebase(base, mine, theirs);
  const saved = save(shapes);
  return { shapes, saved, stored: saved ? shapes : theirs };
}

/** Save one board, keeping the others. An empty board is removed. False when not saved. */
export function saveBoard(storage: StorageLike | null, id: string, shapes: Shape[]): boolean {
  return updateBoards(storage, (boards) => {
    if (shapes.length > 0) boards[id] = shapes;
    else delete boards[id];
  });
}

/**
 * Import: `incoming` boards replace saved boards with the same id; other saved boards stay. Null when not
 * saved, else a function that puts back exactly what was stored.
 */
export function mergeBoards(storage: StorageLike | null, incoming: Boards): (() => void) | null {
  const was = readKey(storage, BOARDS_KEY);
  if (!updateBoards(storage, (boards) => Object.assign(boards, incoming))) return null;
  return () => void (was === null ? removeKey(storage, BOARDS_KEY) : writeKey(storage, BOARDS_KEY, was));
}

/** Sync: `boards` replace every saved board. False when not saved. */
export function replaceBoards(storage: StorageLike | null, boards: Boards): boolean {
  return updateBoards(storage, (saved) => {
    for (const id of Object.keys(saved)) delete saved[id];
    Object.assign(saved, boards);
  });
}

/** Remove every board (Reset). Best effort. */
export function clearBoards(storage: StorageLike | null): void {
  try {
    storage?.removeItem(BOARDS_KEY);
  } catch {
    // storage blocked: nothing to clear
  }
}
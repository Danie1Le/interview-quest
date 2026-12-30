import { describe, expect, it } from "vitest";
import {
  BOARDS_KEY,
  FREE_BOARD,
  MAX_POINTS,
  MAX_SHAPES,
  MAX_TEXT,
  bounds,
  commit,
  handleAt,
  handles,
  hitTest,
  history,
  loadBoard,
  loadBoards,
  redo,
  rebase,
  reduce,
  resize,
  saveBoard,
  saveWithRebase,
  shapeAt,
  shapesInBox,
  undo,
  validateBoards,
  validateShapes,
  type Point,
  type Shape,
} from "../src/logic/whiteboard";
import { href, parseRoute } from "../src/router";
import { exportFile, parseImport } from "../src/logic/backup";
import { createStore } from "../src/logic/store";
import { seed } from "../src/logic/state";
import { FakeStorage, v1State } from "./fakeStorage";

const box: Shape = { id: "a", kind: "rect", x: 10, y: 20, w: 100, h: 50 };
const line: Shape = { id: "b", kind: "line", points: [[0, 0], [30, 40]] };
const label: Shape = { id: "c", kind: "text", x: 5, y: 5, text: "API" };

describe("reduce", () => {
  it("adds, moves, deletes and clears shapes", () => {
    let shapes = reduce([], { type: "add", shape: box });
    shapes = reduce(shapes, { type: "add", shape: line });
    expect(shapes).toEqual([box, line]);

    shapes = reduce(shapes, { type: "move", ids: ["a", "b"], dx: 5, dy: -10 });
    expect(shapes).toEqual([
      { id: "a", kind: "rect", x: 15, y: 10, w: 100, h: 50 },
      { id: "b", kind: "line", points: [[5, -10], [35, 30]] },
    ]);

    shapes = reduce(shapes, { type: "delete", ids: ["a"] });
    expect(shapes.map((s) => s.id)).toEqual(["b"]);
    expect(reduce(shapes, { type: "clear" })).toEqual([]);
  });

  it("replaces a shape by id (text edit)", () => {
    const shapes = reduce([box, label], { type: "set", shape: { ...label, text: "Gateway" } });
    expect(shapes).toEqual([box, { ...label, text: "Gateway" }]);
  });

  it("returns the same array when nothing changes", () => {
    const shapes = [box];
    expect(reduce(shapes, { type: "delete", ids: ["zzz"] })).toBe(shapes);
    expect(reduce(shapes, { type: "move", ids: ["a"], dx: 0, dy: 0 })).toBe(shapes);
    expect(reduce(shapes, { type: "set", shape: label })).toBe(shapes);
    expect(reduce([], { type: "clear" })).toEqual([]);
  });
});

describe("history", () => {
  it("undoes and redoes each committed action", () => {
    let h = history([]);
    h = commit(h, { type: "add", shape: box });
    h = commit(h, { type: "move", ids: ["a"], dx: 10, dy: 0 });
    expect(h.present).toEqual([{ ...box, x: 20 }]);

    h = undo(h);
    expect(h.present).toEqual([box]);
    h = undo(h);
    expect(h.present).toEqual([]);
    expect(undo(h)).toBe(h); // nothing left to undo

    h = redo(h);
    h = redo(h);
    expect(h.present).toEqual([{ ...box, x: 20 }]);
    expect(redo(h)).toBe(h);
  });

  it("a new action after undo drops the redo branch", () => {
    let h = commit(history([]), { type: "add", shape: box });
    h = undo(h);
    h = commit(h, { type: "add", shape: line });
    expect(h.future).toEqual([]);
    expect(h.present).toEqual([line]);
  });

  it("a no-op action adds no undo step", () => {
    const h = history([box]);
    expect(commit(h, { type: "delete", ids: ["nope"] })).toBe(h);
  });

  it("keeps a bounded number of undo steps", () => {
    let h = history([]);
    for (let i = 0; i < 150; i++) h = commit(h, { type: "add", shape: { ...box, id: `s${i}` } });
    expect(h.past.length).toBe(100);
  });
});

describe("rebase: a newer synced copy under unsaved edits", () => {
  const base = [box, line];
  const pen: Shape = { id: "p", kind: "pen", points: [[1, 1]] };

  it("no unsaved edits: the synced copy, as it is", () => {
    const theirs = [line, label];
    expect(rebase(base, base, theirs)).toBe(theirs);
  });

  it("keeps the other device's edits and adds, changes and deletes what this one did", () => {
    const theirs = [{ ...box, x: 99 }, line, label]; // moved a, added c
    let mine = reduce(base, { type: "add", shape: pen });
    mine = reduce(mine, { type: "delete", ids: ["b"] });
    expect(rebase(base, mine, theirs)).toEqual([{ ...box, x: 99 }, label, pen]);
  });

  it("saveWithRebase: an unsaved stroke made before a sync is saved on top of the synced Board, never over it", () => {
    const st = new FakeStorage();
    const store = createStore(st, () => 1000);
    store.saveBoard(FREE_BOARD, [box]);
    const editor = loadBoard(st, FREE_BOARD); // what the open Board loaded
    const mine = [...editor, pen]; // a stroke not saved yet
    store.applySync({ state: store.getSnapshot().state, boards: { [FREE_BOARD]: [box, line] } }); // another device drew a line
    const save = (s: Shape[]) => store.saveBoard(FREE_BOARD, s);
    const both = [box, line, pen];
    expect(saveWithRebase(st, FREE_BOARD, editor, mine, save)).toEqual({ shapes: both, saved: true, stored: both });
    expect(loadBoard(st, FREE_BOARD)).toEqual([box, line, pen]);
  });

  it("saveWithRebase: no sync since the editor loaded: its shapes are saved as they are", () => {
    const st = new FakeStorage();
    saveBoard(st, FREE_BOARD, [box]);
    const mine = [box, pen];
    const r = saveWithRebase(st, FREE_BOARD, [box], mine, (s) => saveBoard(st, FREE_BOARD, s));
    expect(r.shapes).toBe(mine);
    expect(loadBoard(st, FREE_BOARD)).toEqual(mine);
  });

  it("a shape edited here wins over the same shape edited there", () => {
    const mine = reduce(base, { type: "move", ids: ["a"], dx: 5, dy: 0 });
    expect(rebase(base, mine, [{ ...box, x: 99 }, line])).toEqual([{ ...box, x: 15 }, line]);
  });
});

describe("validateShapes", () => {
  it("keeps every valid kind and rounds coordinates", () => {
    const pen: Shape = { id: "p", kind: "pen", points: [[1, 1]] };
    const arrow: Shape = { id: "r", kind: "arrow", points: [[0, 0], [9, 9]] };
    expect(validateShapes([box, line, label, pen, arrow])).toEqual([box, line, label, pen, arrow]);
    expect(validateShapes([{ ...box, x: 10.4, w: 99.6 }])).toEqual([box]);
  });

  it("drops invalid shapes and keeps the rest", () => {
    const bad = [
      null,
      "rect",
      { ...box, kind: "star" },
      { ...box, id: "" },
      { ...box, id: 7 },
      { ...box, x: Number.NaN },
      { ...box, w: -1 },
      { ...box, h: "50" },
      { ...box, x: 1e9 },
      { ...line, points: [[0, 0]] }, // a line needs two points
      { ...line, points: [[0, 0], [1, 1], [2, 2]] },
      { ...line, points: [[0, 0], [1]] },
      { id: "p", kind: "pen", points: [] },
      { id: "p", kind: "pen", points: "0,0" },
      { ...label, text: "   " },
      { ...label, text: 42 },
    ];
    expect(validateShapes([box, ...bad, label])).toEqual([box, label]);
  });

  it("drops duplicate ids, keeping the first", () => {
    expect(validateShapes([box, { ...line, id: "a" }])).toEqual([box]);
  });

  it("is empty for anything that is not an array", () => {
    expect(validateShapes(undefined)).toEqual([]);
    expect(validateShapes({ a: box })).toEqual([]);
  });

  it("caps points per stroke, shapes per board and text length", () => {
    const long: Shape = { id: "p", kind: "pen", points: Array.from({ length: MAX_POINTS + 50 }, (_, i): Point => [i, i]) };
    const [pen] = validateShapes([long]);
    expect(pen.kind === "pen" && pen.points.length).toBe(MAX_POINTS);

    const many = Array.from({ length: MAX_SHAPES + 5 }, (_, i): Shape => ({ ...box, id: `s${i}` }));
    const kept = validateShapes(many);
    expect(kept.length).toBe(MAX_SHAPES);
    expect(kept[0].id).toBe("s0");

    const [text] = validateShapes([{ ...label, text: "x".repeat(MAX_TEXT + 1) }]);
    expect(text.kind === "text" && text.text.length).toBe(MAX_TEXT);
  });

  it("a full board takes no more shapes", () => {
    const full = Array.from({ length: MAX_SHAPES }, (_, i): Shape => ({ ...box, id: `s${i}` }));
    expect(reduce(full, { type: "add", shape: line })).toBe(full);
  });
});

describe("board storage", () => {
  it("saves one board and loads it back", () => {
    const st = new FakeStorage();
    expect(saveBoard(st, "free", [box, label])).toBe(true);
    expect(saveBoard(st, "bitly-your-turn", [line])).toBe(true);
    expect(loadBoards(st)).toEqual({ free: [box, label], "bitly-your-turn": [line] });
    expect(JSON.parse(st.map.get(BOARDS_KEY)!)).toEqual({ free: [box, label], "bitly-your-turn": [line] });
  });

  it("an empty board is removed from storage", () => {
    const st = new FakeStorage();
    saveBoard(st, "free", [box]);
    saveBoard(st, "free", []);
    expect(loadBoards(st)).toEqual({});
  });

  it("loads nothing from missing, corrupt or blocked storage", () => {
    expect(loadBoards(null)).toEqual({});
    expect(loadBoards(new FakeStorage({ [BOARDS_KEY]: "{not json" }))).toEqual({});
    const blocked = new FakeStorage({ [BOARDS_KEY]: JSON.stringify({ free: [box] }) });
    blocked.failGet = true;
    expect(loadBoards(blocked)).toEqual({});
  });

  it("reports a failed save", () => {
    const st = new FakeStorage();
    st.failSet = true;
    expect(saveBoard(st, "free", [box])).toBe(false);
    expect(saveBoard(null, "free", [box])).toBe(false);
  });

  it("never overwrites other boards it could not read", () => {
    const st = new FakeStorage({ [BOARDS_KEY]: JSON.stringify({ other: [box] }) });
    st.failGet = true;
    expect(saveBoard(st, "free", [line])).toBe(false);
    expect(JSON.parse(st.map.get(BOARDS_KEY)!)).toEqual({ other: [box] });
  });
});

describe("validateBoards", () => {
  it("keeps kebab-case board ids with valid shapes", () => {
    const raw = { free: [box, { kind: "nope" }], "yelp-redo": [line], "Bad Id": [box], empty: [], other: "x" };
    expect(validateBoards(raw)).toEqual({ free: [box], "yelp-redo": [line] });
  });

  it("is empty for anything that is not a plain object", () => {
    expect(validateBoards([box])).toEqual({});
    expect(validateBoards(null)).toEqual({});
  });
});

describe("hit testing", () => {
  const big: Shape = { id: "big", kind: "rect", x: 0, y: 0, w: 400, h: 300 };
  const small: Shape = { id: "small", kind: "ellipse", x: 100, y: 100, w: 40, h: 20 };
  const diamond: Shape = { id: "d", kind: "diamond", x: 200, y: 0, w: 100, h: 100 };
  const pen: Shape = { id: "p", kind: "pen", points: [[0, 400], [50, 400], [50, 450]] };

  it("hits a shape's outline within the tolerance", () => {
    expect(hitTest(big, [400, 150])).toBe(true); // right edge
    expect(hitTest(big, [200, 150])).toBe(false); // empty middle
    expect(hitTest(small, [140, 110])).toBe(true); // rightmost point of the ellipse
    expect(hitTest(small, [120, 110])).toBe(false); // centre
    expect(hitTest(diamond, [275, 25])).toBe(true); // on the top-right edge
    expect(hitTest(diamond, [295, 5])).toBe(false); // box corner, outside the diamond
    expect(hitTest(pen, [52, 425])).toBe(true);
    expect(hitTest(pen, [25, 425])).toBe(false);
    expect(hitTest(label, [20, 15])).toBe(true); // text hits anywhere in its box
  });

  it("shapeAt prefers the topmost outline, then the smallest box around the point", () => {
    const shapes = [small, big];
    expect(shapeAt(shapes, [400, 10])?.id).toBe("big");
    expect(shapeAt(shapes, [120, 110])?.id).toBe("small"); // inside both: smallest wins
    expect(shapeAt(shapes, [300, 250])?.id).toBe("big");
    expect(shapeAt(shapes, [900, 900])).toBeUndefined();
  });

  it("shapesInBox selects shapes wholly inside a box drawn either way", () => {
    expect(shapesInBox([big, small, pen], { x: 90, y: 90, w: 60, h: 40 })).toEqual(["small"]);
    expect(shapesInBox([big, small, pen], { x: 500, y: 500, w: -510, h: -510 })).toEqual(["big", "small", "p"]);
  });

  it("bounds covers every kind", () => {
    expect(bounds(pen)).toEqual({ x: 0, y: 400, w: 50, h: 50 });
    expect(bounds(big)).toEqual({ x: 0, y: 0, w: 400, h: 300 });
    expect(bounds(label).w).toBeGreaterThan(0);
  });
});

describe("whiteboard routes", () => {
  it("#/whiteboard is the free board, #/whiteboard/<id> a Step board", () => {
    expect(parseRoute("#/whiteboard")).toEqual({ name: "whiteboard", id: FREE_BOARD });
    expect(parseRoute("#/whiteboard/bitly-your-turn")).toEqual({ name: "whiteboard", id: "bitly-your-turn" });
    expect(parseRoute("#/whiteboard/Not_Kebab")).toEqual({ name: "today" });
    expect(parseRoute("#/whiteboard/a/b")).toEqual({ name: "today" });
  });

  it("only the free board and Board Step ids open; anything else shows Today", () => {
    for (const id of ["constructor", "__proto__", "to-string", "caching", "no-such-step"]) {
      expect(parseRoute(`#/whiteboard/${id}`)).toEqual({ name: "today" });
    }
  });

  it("href is the inverse of parseRoute", () => {
    expect(href({ name: "whiteboard", id: FREE_BOARD })).toBe("#/whiteboard");
    expect(href({ name: "whiteboard", id: "yelp-redo" })).toBe("#/whiteboard/yelp-redo");
    for (const id of [FREE_BOARD, "yelp-redo"]) expect(parseRoute(href({ name: "whiteboard", id }))).toEqual({ name: "whiteboard", id });
  });
});

describe("backup with boards", () => {
  const withBoards = (boards: Record<string, Shape[]>) => new FakeStorage({ [BOARDS_KEY]: JSON.stringify(boards) });

  it("export includes the saved boards and import restores them", () => {
    const from = createStore(withBoards({ free: [box], "bitly-your-turn": [line] }));
    const file = from.exportNow("2026-11-30");
    expect(JSON.parse(file.text).boards).toEqual({ free: [box], "bitly-your-turn": [line] });

    const to = withBoards({ free: [label], "yelp-redo": [label] });
    const store = createStore(to);
    const r = parseImport(file.text, store.getSnapshot().state);
    expect(r.ok && r.kind === "v2" && r.boards).toEqual({ free: [box], "bitly-your-turn": [line] });
    if (!r.ok) return;
    store.applyImport(r);
    // Boards in the file replace boards with the same id; other boards stay.
    expect(loadBoards(to)).toEqual({ free: [box], "bitly-your-turn": [line], "yelp-redo": [label] });
    expect(store.getSnapshot().state).toEqual({ ...from.getSnapshot().state, changed: expect.any(Object) });
  });

  it("export without boards is unchanged", () => {
    expect(JSON.parse(exportFile(seed(), "2026-11-30", {}).text)).not.toHaveProperty("boards");
  });

  it("an old backup without boards imports and keeps the current boards", () => {
    const st = withBoards({ free: [box] });
    const store = createStore(st);
    const r = parseImport(JSON.stringify(seed()), store.getSnapshot().state);
    expect(r).toMatchObject({ ok: true, kind: "v2", boards: undefined });
    if (!r.ok) return;
    store.applyImport(r);
    expect(loadBoards(st)).toEqual({ free: [box] });
  });

  it("invalid boards in a file are dropped, the rest still imports", () => {
    const text = JSON.stringify({ ...seed(), boards: { free: [box, { kind: "blob" }], "Bad Id": [line] } });
    const r = parseImport(text, seed());
    expect(r.ok && r.kind === "v2" && r.boards).toEqual({ free: [box] });
    expect(parseImport(JSON.stringify({ ...seed(), boards: "nope" }), seed())).toMatchObject({ ok: true, boards: {} });
  });

  it("import never overwrites boards it could not read", () => {
    const st = withBoards({ other: [box] });
    const store = createStore(st);
    const r = parseImport(JSON.stringify({ ...seed(), boards: { free: [line] } }), seed());
    if (!r.ok) throw new Error("import failed");
    st.failGet = true;
    store.applyImport(r);
    expect(JSON.parse(st.map.get(BOARDS_KEY)!)).toEqual({ other: [box] });
  });

  it("a v1 import leaves boards alone", () => {
    const st = withBoards({ free: [box] });
    const store = createStore(st);
    const r = parseImport(JSON.stringify(v1State()), store.getSnapshot().state);
    if (!r.ok) throw new Error("v1 import failed");
    store.applyImport(r);
    expect(loadBoards(st)).toEqual({ free: [box] });
  });

  it("reset clears the boards along with everything else", () => {
    const st = withBoards({ free: [box] });
    createStore(st).reset();
    expect(loadBoards(st)).toEqual({});
    expect(st.map.has(BOARDS_KEY)).toBe(false);
  });
});

describe("colour and fill", () => {
  const filled: Shape = { ...box, color: "red", fill: true };

  it("style sets colour and fill on the given shapes; ink is the default and is not stored", () => {
    let shapes = reduce([box, line, label], { type: "style", ids: ["a", "b", "c"], color: "blue" });
    expect(shapes.map((s) => s.color)).toEqual(["blue", "blue", "blue"]);
    shapes = reduce(shapes, { type: "style", ids: ["a", "b"], fill: true });
    expect(shapes[0]).toEqual({ ...box, color: "blue", fill: true });
    expect(shapes[1]).not.toHaveProperty("fill"); // only boxes take a fill
    shapes = reduce(shapes, { type: "style", ids: ["a"], color: "ink", fill: false });
    expect(shapes[0]).toEqual(box);
  });

  it("style that changes nothing returns the same array", () => {
    const shapes = [filled, line];
    expect(reduce(shapes, { type: "style", ids: ["a"], color: "red", fill: true })).toBe(shapes);
    expect(reduce(shapes, { type: "style", ids: ["b"], fill: true })).toBe(shapes);
    expect(reduce(shapes, { type: "style", ids: [], color: "green" })).toBe(shapes);
  });

  it("validate keeps valid colour and fill and defaults the rest", () => {
    expect(validateShapes([filled, { ...line, color: "green" }])).toEqual([filled, { ...line, color: "green" }]);
    expect(validateShapes([{ ...box, color: "ink" }])).toEqual([box]);
    expect(validateShapes([{ ...box, color: "pink", fill: "yes" }])).toEqual([box]);
    expect(validateShapes([{ ...line, fill: true }])).toEqual([line]);
    expect(validateShapes([{ ...label, color: 3 }])).toEqual([label]);
  });

  it("old boards without colour or fill load as ink with no fill", () => {
    expect(validateBoards({ free: [box, line] })).toEqual({ free: [box, line] });
  });
});

describe("resize", () => {
  it("a box has four corner handles, a line or arrow its two ends, others none", () => {
    expect(handles(box).map((h) => h.name)).toEqual(["nw", "ne", "sw", "se"]);
    expect(handles(box).find((h) => h.name === "se")?.at).toEqual([110, 70]);
    expect(handles(line)).toEqual([{ name: "start", at: [0, 0] }, { name: "end", at: [30, 40] }]);
    expect(handles(label)).toEqual([]);
    expect(handles({ id: "p", kind: "pen", points: [[0, 0], [5, 5]] })).toEqual([]);
  });

  it("handleAt finds the handle under a point", () => {
    expect(handleAt(box, [108, 72])).toBe("se");
    expect(handleAt(box, [60, 45])).toBeNull();
  });

  it("dragging a corner keeps the opposite corner fixed, even past it", () => {
    expect(resize(box, "se", [150, 100])).toEqual({ ...box, w: 140, h: 80 });
    expect(resize(box, "nw", [0, 0])).toEqual({ ...box, x: 0, y: 0, w: 110, h: 70 });
    expect(resize(box, "nw", [200, 100])).toEqual({ ...box, x: 110, y: 70, w: 90, h: 30 });
  });

  it("dragging a line end moves only that end and keeps the style", () => {
    expect(resize({ ...line, color: "red" }, "end", [90, 90])).toEqual({ ...line, color: "red", points: [[0, 0], [90, 90]] });
    expect(resize(line, "start", [5, 5])).toEqual({ ...line, points: [[5, 5], [30, 40]] });
  });
});

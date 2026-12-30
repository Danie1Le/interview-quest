// Whiteboard screen: an Excalidraw-like board for mock practice. The shape model lives in
// logic/whiteboard.ts; this file turns pointer and keyboard input into its actions, draws the
// shapes as SVG in theme-aware colours, and saves the board shortly after each change.
import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type MouseEvent, type PointerEvent } from "react";
import type { Store } from "../logic/store";
import { useStore } from "../StateProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  ArrowIcon,
  ClearBoardIcon,
  DiamondOutlineIcon,
  DownloadIcon,
  EllipseIcon,
  EraserIcon,
  FillIcon,
  HandIcon,
  LineIcon,
  PencilIcon,
  PointerIcon,
  RectIcon,
  RedoIcon,
  TextIcon,
  TrashIcon,
  UndoIcon,
} from "../components/icons";
import { downloadBlob } from "../download";
import { STEPS } from "../content/videos";
import { useTheme, type Theme } from "../theme";
import { StepBrief } from "./whiteboard/StepBrief";
import {
  COLORS,
  FONT_SIZE,
  FREE_BOARD,
  LINE_HEIGHT,
  MAX_POINTS,
  MAX_TEXT,
  bounds,
  commit,
  handleAt,
  handles,
  hitTest,
  history,
  isBox,
  loadBoard,
  rebase,
  redo,
  resize,
  saveWithRebase,
  shapeAt,
  shapesInBox,
  storedBoard,
  undo,
  type Action,
  type Box,
  type BoxKind,
  type Handle,
  type PathKind,
  type Point,
  type Shape,
  type StrokeColor,
} from "../logic/whiteboard";

type Tool = "select" | BoxKind | PathKind | "text" | "eraser" | "hand";

/** Toolbar order sets the number shortcut (1 to 9), as in Excalidraw; the Hand has only its letter. */
const TOOLS: { tool: Tool; label: string; key: string; Icon: ComponentType<{ className?: string }> }[] = [
  { tool: "select", label: "Select", key: "v", Icon: PointerIcon },
  { tool: "rect", label: "Rectangle", key: "r", Icon: RectIcon },
  { tool: "diamond", label: "Diamond", key: "d", Icon: DiamondOutlineIcon },
  { tool: "ellipse", label: "Ellipse", key: "o", Icon: EllipseIcon },
  { tool: "arrow", label: "Arrow", key: "a", Icon: ArrowIcon },
  { tool: "line", label: "Line", key: "l", Icon: LineIcon },
  { tool: "pen", label: "Draw", key: "p", Icon: PencilIcon },
  { tool: "text", label: "Text", key: "t", Icon: TextIcon },
  { tool: "eraser", label: "Eraser", key: "e", Icon: EraserIcon },
  { tool: "hand", label: "Hand (pan)", key: "h", Icon: HandIcon },
];

const SAVE_DELAY_MS = 400;
const BUTTON = "relative inline-flex size-9 cursor-pointer items-center justify-center rounded-[10px] border-0";
const IDLE = `${BUTTON} bg-transparent text-text hover:bg-track disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent`;

type Drag =
  | { mode: "pan"; from: Point; pan: Point }
  | { mode: "move"; from: Point; ids: string[] }
  | { mode: "marquee"; from: Point; keep: string[] }
  | { mode: "erase" }
  | { mode: "draw"; from: Point; tool: BoxKind | PathKind }
  | { mode: "resize"; handle: Handle; shape: Shape };

interface Editing {
  id: string;
  x: number;
  y: number;
  text: string;
  isNew: boolean;
  color?: StrokeColor;
}

/** Stroke colours per theme; ink is the theme's text colour (`currentColor`). Each reads on both grounds. */
const PALETTE: Record<Exclude<StrokeColor, "ink">, Record<Theme, string>> = {
  red: { light: "#c92a2a", dark: "#ff8787" },
  green: { light: "#2b8a3e", dark: "#69db7c" },
  blue: { light: "#1864ab", dark: "#74c0fc" },
  orange: { light: "#d9480f", dark: "#ffa94d" },
};
const COLOR_NAMES: Record<StrokeColor, string> = { ink: "Ink", red: "Red", green: "Green", blue: "Blue", orange: "Orange" };
const paint = (c: StrokeColor | undefined, theme: Theme) => (c && c !== "ink" ? PALETTE[c][theme] : undefined);

const RESIZE_CURSOR: Record<Handle, string> = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", start: "move", end: "move" };

/** Colour and fill for new shapes, also applied to the selection. */
interface Pen {
  color: StrokeColor;
  fill: boolean;
}

/** `s` in the pen's colour and fill (fill on boxes only). */
function dressed(s: Shape, pen: Pen): Shape {
  const out = { ...s };
  if (pen.color !== "ink") out.color = pen.color;
  if (pen.fill && isBox(out)) out.fill = true;
  return out;
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** The shape being drawn, from the press point `a` to the pointer `b`. Pen strokes grow point by point. */
function drawn(tool: BoxKind | PathKind, id: string, a: Point, b: Point, prev: Shape | null): Shape {
  if (tool === "pen") {
    const pts = prev && prev.kind === "pen" ? prev.points : [a];
    const last = pts[pts.length - 1];
    const keep = pts.length >= MAX_POINTS || Math.hypot(b[0] - last[0], b[1] - last[1]) < 2;
    return { id, kind: "pen", points: keep ? pts : [...pts, b] };
  }
  if (tool === "arrow" || tool === "line") return { id, kind: tool, points: [a, b] };
  return { id, kind: tool, x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
}

/** Big enough to keep: a click without a drag draws nothing (except a pen dot). */
function worthKeeping(s: Shape): boolean {
  if (s.kind === "pen") return true;
  const b = bounds(s);
  return b.w + b.h >= 4;
}

const pathD = (pts: Point[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("") + (pts.length === 1 ? "l0 0" : "");

function arrowHead([ax, ay]: Point, [bx, by]: Point): string {
  const angle = Math.atan2(by - ay, bx - ax);
  const len = Math.min(16, Math.hypot(bx - ax, by - ay) / 2);
  const wing = (turn: number) => `${bx - len * Math.cos(angle + turn)} ${by - len * Math.sin(angle + turn)}`;
  return `M${wing(0.45)}L${bx} ${by}L${wing(-0.45)}`;
}

/** The light fill: the stroke colour at low opacity, so it reads in both themes. */
const tint = (fill: true | undefined) => (fill ? { fill: "currentColor", fillOpacity: 0.15 } : {});

/** One shape in board coordinates. Strokes inherit `currentColor` and the stroke style of the parent group. */
const ShapeView = memo(function ShapeView({ s }: { s: Shape }) {
  switch (s.kind) {
    case "rect":
      return <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={Math.min(8, s.w / 4, s.h / 4)} {...tint(s.fill)} />;
    case "diamond":
      return <path d={`M${s.x + s.w / 2} ${s.y}L${s.x + s.w} ${s.y + s.h / 2}L${s.x + s.w / 2} ${s.y + s.h}L${s.x} ${s.y + s.h / 2}Z`} {...tint(s.fill)} />;
    case "ellipse":
      return <ellipse cx={s.x + s.w / 2} cy={s.y + s.h / 2} rx={s.w / 2} ry={s.h / 2} {...tint(s.fill)} />;
    case "line":
    case "pen":
      return <path d={pathD(s.points)} />;
    case "arrow":
      return <path d={pathD(s.points) + arrowHead(s.points[0], s.points[1])} />;
    case "text":
      return (
        <text fill="currentColor" stroke="none" fontSize={FONT_SIZE}>
          {s.text.split("\n").map((line, i) => (
            <tspan key={i} x={s.x} y={s.y + (i + 0.8) * FONT_SIZE * LINE_HEIGHT}>
              {line}
            </tspan>
          ))}
        </text>
      );
  }
});

/** One board shape, faded while the eraser marks it and offset while it is dragged. Memoized so a drag re-renders only what moves. */
const ShapeNode = memo(function ShapeNode({ s, color, faded, dx, dy }: { s: Shape; color?: string; faded?: boolean; dx?: number; dy?: number }) {
  return (
    <g color={color} opacity={faded ? 0.25 : undefined} transform={dx || dy ? `translate(${dx} ${dy})` : undefined}>
      <ShapeView s={s} />
    </g>
  );
});

/** Dashed outline for the selection and the selection box. */
const DASHED = { stroke: "var(--muted)", strokeWidth: 1, strokeDasharray: "4 4" };

/** Draw the board as a PNG: the shapes' own area plus a margin, on the theme background, at 2x. */
async function exportPng(svg: SVGSVGElement, shapes: Shape[], filename: string) {
  const all = shapes.map(bounds);
  const pad = 24;
  const x = Math.min(...all.map((b) => b.x)) - pad;
  const y = Math.min(...all.map((b) => b.y)) - pad;
  const w = Math.max(...all.map((b) => b.x + b.w)) + pad - x;
  const h = Math.max(...all.map((b) => b.y + b.h)) + pad - y;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll("[data-ui]").forEach((n) => n.remove());
  clone.querySelector("[data-shapes]")?.removeAttribute("transform");
  const style = getComputedStyle(svg);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  clone.setAttribute("width", String(w));
  clone.setAttribute("height", String(h));
  clone.setAttribute("style", `color:${style.color};font-family:${style.fontFamily}`);
  const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  for (const [k, v] of Object.entries({ x, y, width: w, height: h, fill: getComputedStyle(document.body).backgroundColor })) {
    bg.setAttribute(k, String(v));
  }
  clone.prepend(bg);

  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = w * 2;
    canvas.height = h * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(2, 2);
    ctx.drawImage(img, 0, 0);
    canvas.toBlob((blob) => blob && downloadBlob(filename, blob), "image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Goes up each time Sync or another tab saved: this Board may have changed. */
const savesElsewhere = (store: Store) => store.getSnapshot().synced + store.getSnapshot().external;

/** One board, saved under its id. Mount with `key={id}` so each board starts with its own history. */
export function Whiteboard({ id }: { id: string }) {
  const store = useStore();
  const [h, setH] = useState(() => history(loadBoard(store.storage, id)));
  const [tool, setTool] = useState<Tool>("select");
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [offset, setOffset] = useState<Point>([0, 0]);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [erasing, setErasing] = useState<string[]>([]);
  const [pan, setPan] = useState<Point>([0, 0]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [saved, setSaved] = useState(true);
  const [pen, setPen] = useState<Pen>({ color: "ink", fill: false });
  const [resized, setResized] = useState<Shape | null>(null);
  const theme = useTheme();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const spaceHeld = useRef(false);
  const editingRef = useRef(editing);
  editingRef.current = editing;

  const shapes = h.present;
  const act = useCallback((a: Action) => setH((prev) => commit(prev, a)), []);

  // Save a moment after the last change, and right away when leaving the board or the page.
  // `stored` is what storage held at the last load or save, so undoing back to it needs no save. A save that
  // failed leaves it as it was, so a reload keeps the strokes that are only here.
  const latest = useRef({ shapes, dirty: false });
  const stored = useRef(shapes);
  const flush = useCallback(() => {
    if (!latest.current.dirty) return;
    const mine = latest.current.shapes;
    const r = saveWithRebase(store.storage, id, stored.current, mine, (s) => store.saveBoard(id, s));
    stored.current = r.stored;
    latest.current = { shapes: r.shapes, dirty: !r.saved };
    setSaved(r.saved);
    if (r.shapes !== mine) setH((prev) => history(rebase(mine, prev.present, r.shapes)));
  }, [store, id]);
  useEffect(() => {
    latest.current = { shapes, dirty: shapes !== stored.current };
    if (!latest.current.dirty) return setSaved(true);
    const t = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [shapes, flush]);
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  // Sync or another tab saved: take this Board from storage, with edits not saved yet on top (`rebase`), so
  // both drawings are kept. Mid-gesture or mid-text it waits for the end of it (a save meanwhile rebases the
  // same way, in `flush`). Undo history starts over.
  const saves = useSyncExternalStore(store.subscribe, () => savesElsewhere(store));
  const seen = useRef(saves);
  const reloadIfChanged = useCallback(() => {
    if (seen.current === savesElsewhere(store)) return;
    seen.current = savesElsewhere(store);
    const theirs = storedBoard(store.storage, id, stored.current);
    if (theirs === stored.current) return; // this Board did not change
    const mine = latest.current.shapes;
    const next = rebase(stored.current, mine, theirs);
    stored.current = theirs;
    latest.current = { shapes: next, dirty: next !== theirs }; // now: a save can come before the next render
    setH((prev) => history(rebase(mine, prev.present, next)));
  }, [store, id]);
  useEffect(() => {
    if (!drag.current && !editingRef.current) reloadIfChanged();
  }, [saves, reloadIfChanged]);

  const live = selected.filter((sid) => shapes.some((s) => s.id === sid));
  /** The one selected shape, when exactly one is selected: it shows resize handles. */
  const single = live.length === 1 && tool === "select" ? shapes.find((s) => s.id === live[0]) : undefined;

  const finishText = () => {
    const ed = editingRef.current;
    if (!ed) return;
    editingRef.current = null;
    setEditing(null);
    reloadIfChanged();
    const text = ed.text.trimEnd();
    const shape: Shape = { id: ed.id, kind: "text", x: ed.x, y: ed.y, text, ...(ed.color && { color: ed.color }) };
    if (text.trim() === "") {
      if (!ed.isNew) act({ type: "delete", ids: [ed.id] });
    } else act(ed.isNew ? { type: "add", shape } : { type: "set", shape });
    setTool("select");
  };

  const startText = (p: Point) => {
    const hit = shapeAt(shapes, p);
    const ed = hit?.kind === "text" ? { ...hit, isNew: false } : { id: newId(), x: p[0], y: p[1] - FONT_SIZE / 2, text: "", isNew: true, color: pen.color === "ink" ? undefined : pen.color };
    editingRef.current = ed;
    setEditing(ed);
    setSelected([]);
  };

  const toBoard = (e: { clientX: number; clientY: number }): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    return [Math.round(e.clientX - r.left - pan[0]), Math.round(e.clientY - r.top - pan[1])];
  };

  /** Ids of the shapes the eraser touches at `p`. */
  const erasable = (p: Point) => shapes.filter((s) => hitTest(s, p, 8)).map((s) => s.id);

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.preventDefault(); // keeps focus where it is (the text editor) and stops text selection
    if (editingRef.current) return finishText();
    if (drag.current || (e.button !== 0 && e.button !== 1)) return; // one gesture at a time
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toBoard(e);
    if (e.button === 1 || spaceHeld.current || tool === "hand") {
      drag.current = { mode: "pan", from: [e.clientX, e.clientY], pan };
      return;
    }
    if (tool === "select") {
      const handle = single && handleAt(single, p);
      if (single && handle) {
        drag.current = { mode: "resize", handle, shape: single };
        return;
      }
      const hit = shapeAt(shapes, p);
      if (!hit) {
        const keep = e.shiftKey ? live : [];
        setSelected(keep);
        setMarquee({ x: p[0], y: p[1], w: 0, h: 0 });
        drag.current = { mode: "marquee", from: p, keep };
        return;
      }
      const ids = e.shiftKey
        ? live.includes(hit.id) ? live.filter((s) => s !== hit.id) : [...live, hit.id]
        : live.includes(hit.id) ? live : [hit.id];
      setSelected(ids);
      drag.current = { mode: "move", from: p, ids };
    } else if (tool === "eraser") {
      drag.current = { mode: "erase" };
      setErasing(erasable(p));
    } else if (tool === "text") {
      startText(p);
    } else {
      drag.current = { mode: "draw", from: p, tool };
      setDraft(dressed(drawn(tool, newId(), p, p, null), pen));
    }
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    const p = toBoard(e);
    if (!d) {
      if (tool !== "select") return;
      const handle = single && handleAt(single, p);
      e.currentTarget.style.cursor = handle ? RESIZE_CURSOR[handle] : shapeAt(shapes, p) ? "move" : "";
      return;
    }
    if (d.mode === "pan") setPan([d.pan[0] + e.clientX - d.from[0], d.pan[1] + e.clientY - d.from[1]]);
    else if (d.mode === "move") setOffset([p[0] - d.from[0], p[1] - d.from[1]]);
    else if (d.mode === "marquee") {
      setMarquee({ x: Math.min(d.from[0], p[0]), y: Math.min(d.from[1], p[1]), w: Math.abs(p[0] - d.from[0]), h: Math.abs(p[1] - d.from[1]) });
    }
    else if (d.mode === "erase") {
      const hits = erasable(p);
      if (hits.length) setErasing((prev) => [...new Set([...prev, ...hits])]);
    } else if (d.mode === "resize") setResized(resize(d.shape, d.handle, p));
    else if (draft) setDraft(dressed(drawn(d.tool, draft.id, d.from, p, draft), pen));
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    reloadIfChanged(); // first, so the gesture below lands on the Board as it is now
    if (d.mode === "move") {
      act({ type: "move", ids: d.ids, dx: offset[0], dy: offset[1] });
      setOffset([0, 0]);
    } else if (d.mode === "marquee" && marquee) {
      setSelected([...new Set([...d.keep, ...shapesInBox(shapes, marquee)])]);
      setMarquee(null);
    } else if (d.mode === "erase") {
      act({ type: "delete", ids: erasing });
      setErasing([]);
    } else if (d.mode === "resize") {
      if (resized && worthKeeping(resized)) act({ type: "set", shape: resized });
      setResized(null);
    } else if (d.mode === "draw" && draft) {
      setDraft(null);
      if (!worthKeeping(draft)) return;
      act({ type: "add", shape: draft });
      // Like Excalidraw: after a shape, back to Select with it selected; the pen stays on.
      if (draft.kind !== "pen") {
        setTool("select");
        setSelected([draft.id]);
      }
    }
  };

  /** A gesture the browser took over (e.g. a touch turned into a scroll) changes nothing. */
  const onPointerCancel = () => {
    drag.current = null;
    setDraft(null);
    setOffset([0, 0]);
    setMarquee(null);
    setErasing([]);
    setResized(null);
    reloadIfChanged();
  };

  /** New shapes take the pen; a selection takes the change too, as one undo step. */
  const applyStyle = (change: Partial<Pen>) => {
    setPen((prev) => ({ ...prev, ...change }));
    if (live.length > 0) act({ type: "style", ids: live, ...change });
  };

  const onDoubleClick = (e: MouseEvent) => {
    if (tool === "select") startText(toBoard(e));
  };

  const deleteSelected = () => {
    act({ type: "delete", ids: live });
    setSelected([]);
  };
  const pickTool = (t: Tool) => {
    setTool(t);
    if (t !== "select") setSelected([]);
  };

  // Shortcuts. Ignored while typing (text editor or any field) and while the clear dialog is open.
  const keys = useRef({ pickTool, deleteSelected });
  keys.current = { pickTool, deleteSelected };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest?.("input, textarea, select, dialog, [contenteditable='true']")) return;
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (k === "z" || k === "y")) {
        e.preventDefault();
        if (!drag.current) setH((prev) => (k === "y" || e.shiftKey ? redo(prev) : undo(prev)));
      } else if (mod || e.altKey) {
        return;
      } else if (k === "delete" || k === "backspace") {
        e.preventDefault();
        keys.current.deleteSelected();
      } else if (k === "escape") {
        setSelected([]);
      } else if (k === " ") {
        if (t.closest?.("button, a")) return;
        e.preventDefault(); // pan instead of scrolling the page
        spaceHeld.current = true;
      } else {
        const i = TOOLS.findIndex((x, n) => x.key === k || String(n + 1) === k);
        if (i >= 0) keys.current.pickTool(TOOLS[i].tool);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " ") spaceHeld.current = false;
    };
    const onBlur = () => (spaceHeld.current = false); // Space released in another window
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const fading = new Set(erasing);
  const shown = resized ? shapes.map((s) => (s.id === resized.id ? resized : s)) : shapes;
  const actions = [
    { label: "Undo", title: "Undo — Ctrl+Z", Icon: UndoIcon, disabled: h.past.length === 0, run: () => setH(undo) },
    { label: "Redo", title: "Redo — Ctrl+Shift+Z or Ctrl+Y", Icon: RedoIcon, disabled: h.future.length === 0, run: () => setH(redo) },
    { label: "Delete selected", title: "Delete selected — Delete", Icon: TrashIcon, disabled: live.length === 0, run: deleteSelected },
    { label: "Clear board", title: "Clear board", Icon: ClearBoardIcon, disabled: shapes.length === 0, run: () => setConfirmClear(true) },
    {
      label: "Export PNG",
      title: "Export PNG",
      Icon: DownloadIcon,
      disabled: shapes.length === 0,
      run: () => svgRef.current && void exportPng(svgRef.current, shapes, `whiteboard-${id}.png`),
    },
  ];
  // Only a drag in progress gives a non-zero offset.
  const moving = (s: Shape) => (offset[0] !== 0 || offset[1] !== 0) && live.includes(s.id);
  const cursor = tool === "select" ? undefined : tool === "hand" ? "grab" : tool === "text" ? "text" : "crosshair";
  const step = STEPS.find((s) => s.id === id); // the free Board has none
  const title = id === FREE_BOARD ? "Whiteboard" : (step?.title ?? id);

  // A button clicked with the mouse gives the focus back, so holding Space pans the Board instead of pressing it again.
  // Taps, keys and screen readers keep it, and so do browsers whose click has no `pointerType` (Safari before 18.2,
  // Firefox before 129). A button that moved the focus elsewhere no longer has it to give.
  const releaseFocus = (e: MouseEvent) => {
    if ((e.nativeEvent as globalThis.PointerEvent).pointerType === "mouse") (e.target as HTMLElement).closest("button")?.blur();
  };

  return (
    <section aria-labelledby="wb-h1" className="flex flex-1 flex-col" onClick={releaseFocus}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h1 id="wb-h1" className="m-0 text-[20px] leading-[1.3] font-semibold">
          {title}
        </h1>
        <p role="status" className={`m-0 text-[13px] ${saved ? "text-muted" : "text-danger"}`}>
          {saved ? "Saved in this browser" : "Not saved: this board is only in this tab."}
        </p>
      </div>
      {step && <StepBrief step={step} />}

      <div className="relative min-h-[360px] flex-1 overflow-hidden rounded-panel border border-border bg-ground">
        <div
          role="toolbar"
          aria-label="Whiteboard tools"
          className="absolute top-3 left-1/2 z-10 flex w-max max-w-[calc(100%-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-0.5 rounded-card border border-border bg-surface p-1"
        >
          {TOOLS.map(({ tool: t, label, key, Icon }, i) => (
            <button
              key={t}
              type="button"
              aria-label={label}
              aria-pressed={tool === t}
              aria-keyshortcuts={i < 9 ? `${key.toUpperCase()} ${i + 1}` : key.toUpperCase()}
              title={i < 9 ? `${label} — ${key.toUpperCase()} or ${i + 1}` : `${label} — ${key.toUpperCase()}, Space+drag or middle-drag`}
              onClick={() => pickTool(t)}
              className={tool === t ? `${BUTTON} bg-text text-on-ink` : IDLE}
            >
              <Icon className="size-[18px]" />
              <span aria-hidden="true" className="absolute right-[3px] bottom-[1px] text-[9px] leading-none opacity-70">
                {i < 9 && i + 1}
              </span>
            </button>
          ))}
          <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" />
          {actions.map(({ label, title: tip, Icon, disabled, run }) => (
            <button key={label} type="button" aria-label={label} title={tip} className={IDLE} disabled={disabled} onClick={run}>
              <Icon className="size-[18px]" />
            </button>
          ))}
        </div>

        <svg
          ref={svgRef}
          role="img"
          aria-label={`${title} drawing, ${shapes.length} ${shapes.length === 1 ? "shape" : "shapes"}`}
          className="absolute inset-0 block size-full touch-none select-none text-text"
          style={{ cursor }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onDoubleClick={onDoubleClick}
        >
          <g data-shapes="" transform={`translate(${pan[0]} ${pan[1]})`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            {shown.map((s) =>
              s.id === editing?.id ? null : (
                <ShapeNode
                  key={s.id}
                  s={s}
                  color={paint(s.color, theme)}
                  faded={fading.has(s.id)}
                  dx={moving(s) ? offset[0] : 0}
                  dy={moving(s) ? offset[1] : 0}
                />
              ),
            )}
            {draft && <ShapeNode s={draft} color={paint(draft.color, theme)} />}
            {live.map((sid) => {
              const s = shown.find((x) => x.id === sid)!;
              const b = bounds(s);
              const [dx, dy] = moving(s) ? offset : [0, 0];
              return (
                <rect
                  key={sid}
                  data-ui=""
                  x={b.x + dx - 6}
                  y={b.y + dy - 6}
                  width={b.w + 12}
                  height={b.h + 12}
                  rx={4}
                  {...DASHED}
                />
              );
            })}
            {single &&
              handles(shown.find((s) => s.id === single.id)!).map(({ name, at }) => (
                <rect
                  key={name}
                  data-ui=""
                  x={at[0] + (moving(single) ? offset[0] : 0) - 4}
                  y={at[1] + (moving(single) ? offset[1] : 0) - 4}
                  width={8}
                  height={8}
                  rx={2}
                  fill="var(--ground)"
                  stroke="var(--muted)"
                  strokeWidth={1}
                />
              ))}
            {marquee && <rect data-ui="" x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} {...DASHED} />}
          </g>
        </svg>

        <div
          role="toolbar"
          aria-label="Colour and fill"
          className="absolute bottom-3 left-3 z-10 flex items-center gap-0.5 rounded-card border border-border bg-surface p-1"
        >
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Colour: ${COLOR_NAMES[c]}`}
              aria-pressed={pen.color === c}
              title={`Colour: ${COLOR_NAMES[c]}`}
              onClick={() => applyStyle({ color: c })}
              className={pen.color === c ? `${BUTTON} bg-track` : IDLE}
            >
              <span aria-hidden="true" className="size-4 rounded-full" style={{ background: paint(c, theme) ?? "var(--text)" }} />
            </button>
          ))}
          <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" />
          <button
            type="button"
            aria-label="Light fill"
            aria-pressed={pen.fill}
            title="Light fill for rectangles, diamonds and ellipses"
            onClick={() => applyStyle({ fill: !pen.fill })}
            className={pen.fill ? `${BUTTON} bg-text text-on-ink` : IDLE}
          >
            <FillIcon className="size-[18px]" />
          </button>
        </div>

        {editing && (
          <textarea
            aria-label="Text"
            autoFocus
            value={editing.text}
            maxLength={MAX_TEXT}
            onChange={(e) => {
              const next = { ...editing, text: e.target.value };
              editingRef.current = next;
              setEditing(next);
            }}
            onBlur={finishText}
            onKeyDown={(e) => {
              if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) finishText();
            }}
            rows={Math.max(1, editing.text.split("\n").length)}
            spellCheck={false}
            className="absolute m-0 resize-none overflow-hidden border-0 bg-transparent p-0 text-text outline-none"
            style={{
              color: paint(editing.color, theme),
              left: editing.x + pan[0],
              top: editing.y + pan[1],
              fontSize: FONT_SIZE,
              lineHeight: LINE_HEIGHT,
              width: `${Math.max(4, ...editing.text.split("\n").map((l) => l.length + 2))}ch`,
            }}
          />
        )}

        {shapes.length === 0 && !draft && !editing && (
          <p className="pointer-events-none absolute inset-x-4 top-1/2 m-0 text-center text-muted">
            Pick a tool and start drawing. Keys 1 to 9 switch tools.
          </p>
        )}
      </div>

      {confirmClear && (
        <ConfirmDialog
          title="Clear board"
          body="Remove every shape from this board? Undo brings them back until you leave the page."
          confirmLabel="Clear"
          onConfirm={() => {
            act({ type: "clear" });
            setSelected([]);
            setConfirmClear(false);
          }}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </section>
  );
}

// The three.js side of the office (issue #58). OfficeScene.tsx imports this
// module lazily, so three.js is a separate chunk in dev and evaluated only on
// first use; vite-plugin-singlefile still inlines it into dist/index.html, so
// it works offline from file:// (ADR-0001). Named imports keep it tree-shaken.
import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import {
  IDLE_NODE,
  STATIONS,
  STATION_IDS,
  TROPHY_SLOTS,
  decorFor,
  faceOf,
  nodePoint,
  pathLength,
  planWalk,
  pointAlong,
  replan,
  trophyCount,
  walkSpeed,
  type DecorId,
  type Pt,
  type StationId,
  type Walk,
} from "./path";

export type OfficeProps = {
  level: number;
  badges: number;
  active: StationId | null;
  doneToday: Partial<Record<StationId, boolean>>;
};

export type OfficeHandle = {
  update(p: OfficeProps): void;
  /** Walk to `to`, then call `done`. Off-screen, hidden or with reduced motion, it arrives at once. A later walk cancels this one's `done`. */
  walkTo(to: StationId, done: () => void): void;
  /** True when walkTo(to) would show a walk: tab visible, motion allowed, not already standing there, and both
   * the character and station `to` inside the viewport. */
  canWalk(to: StationId): boolean;
  dispose(): void;
};

type Palette = { bg: number; floor: number; wallBack: number; wallLeft: number; trim: number; hemiSky: number; hemiGround: number };
const DARK: Palette = { bg: 0x161615, floor: 0x2c2925, wallBack: 0x2a2926, wallLeft: 0x232220, trim: 0x3a3934, hemiSky: 0xffe6c4, hemiGround: 0x2a241d };
const LIGHT: Palette = { bg: 0xf4f3f1, floor: 0xcdc3b3, wallBack: 0xe8e6e1, wallLeft: 0xdcd9d2, trim: 0xb9b4aa, hemiSky: 0xfff4e6, hemiGround: 0x8a8070 };

const C = {
  wood: 0x7a5a40,
  woodDark: 0x4e3b2c,
  black: 0x1c1c1b,
  screen: 0x0e1f1d,
  teal: 0x5fb3a8,
  gold: 0xe5b552,
  muted: 0xa3a29d,
  cream: 0xecebe7,
  board: 0xe9e7e1,
  frame: 0x8a8984,
  cork: 0xa77b4f,
  rust: 0x8a4f3a,
  red: 0xd0584f,
  leaf: 0x5f9a5c,
  leafDark: 0x497a48,
  pot: 0xb8653d,
  skin: 0xe0b48a,
  hair: 0x3b2a20,
  shirt: 0x5fb3a8,
  pants: 0x3a3a46,
  rug: 0x264541,
  rugInner: 0x2f5752,
  night: 0x1d3550,
  plinth: 0x3a3934,
};

const isDark = () => document.documentElement.dataset.theme !== "light";
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Creates the scene on `canvas`. Throws when WebGL 2 is unavailable (the caller shows the fallback). */
export function createOffice(canvas: HTMLCanvasElement, events: { onPick(s: StationId): void; onLost(): void }): OfficeHandle {
  // Probe here instead of letting three.js fail: its failure path logs console.error.
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "low-power" });
  if (!gl) throw new Error("WebGL 2 is not available");

  const renderer = new WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 2, 0.1, 100);

  // ---- materials and builders ----
  const mats = new Map<string, Material>();
  const std = (color: number, glow = 0): MeshStandardMaterial => {
    const key = `s${color}|${glow}`;
    let m = mats.get(key) as MeshStandardMaterial | undefined;
    if (!m) {
      m = new MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, emissive: glow ? color : 0, emissiveIntensity: glow });
      mats.set(key, m);
    }
    return m;
  };
  const flat = (color: number, opacity = 1): MeshBasicMaterial => {
    const key = `b${color}|${opacity}`;
    let m = mats.get(key) as MeshBasicMaterial | undefined;
    if (!m) {
      m = new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
      mats.set(key, m);
    }
    return m;
  };
  type M = number | Material;
  const put = (parent: Object3D, geo: BufferGeometry, m: M, x: number, y: number, z: number): Mesh => {
    const mesh = new Mesh(geo, typeof m === "number" ? std(m) : m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = !(mesh.material instanceof MeshBasicMaterial);
    parent.add(mesh);
    return mesh;
  };
  const box = (p: Object3D, w: number, h: number, d: number, m: M, x: number, y: number, z: number) => put(p, new BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (p: Object3D, rt: number, rb: number, h: number, m: M, x: number, y: number, z: number, seg = 8) =>
    put(p, new CylinderGeometry(rt, rb, h, seg), m, x, y, z);
  const group = (p: Object3D, x = 0, y = 0, z = 0, ry = 0): Group => {
    const g = new Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    p.add(g);
    return g;
  };

  // ---- light ----
  const hemi = new HemisphereLight(0xffffff, 0x000000, 1.5);
  scene.add(hemi);
  const sun = new DirectionalLight(0xffd9a8, 2.2);
  sun.position.set(3, 9, 6);
  sun.target.position.set(0, 0, -1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 25 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const glowLight = new PointLight(C.teal, 3, 4, 2); // monitor glow
  glowLight.position.set(-3, 1.6, -2.9);
  scene.add(glowLight);

  // ---- room ----
  const floorM = new MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  const wallBackM = new MeshStandardMaterial({ roughness: 0.95, flatShading: true });
  const wallLeftM = new MeshStandardMaterial({ roughness: 0.95, flatShading: true });
  const trimM = new MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  for (const m of [floorM, wallBackM, wallLeftM, trimM]) mats.set(m.uuid, m);
  box(scene, 10, 0.2, 7.4, floorM, 0, -0.1, -0.3).castShadow = false;
  box(scene, 10.2, 3, 0.2, wallBackM, -0.1, 1.5, -4.1).castShadow = false;
  box(scene, 0.2, 3, 7.4, wallLeftM, -5.1, 1.5, -0.3).castShadow = false;
  box(scene, 10, 0.14, 0.06, trimM, 0, 0.07, -3.97);
  box(scene, 0.06, 0.14, 7.4, trimM, -4.97, 0.07, -0.3);
  // floor boards
  for (let i = 1; i < 8; i++) box(scene, 10, 0.004, 0.02, trimM, 0, 0.002, -4 + i * 0.925).receiveShadow = true;

  const applyTheme = () => {
    const p = isDark() ? DARK : LIGHT;
    scene.background = new Color(p.bg);
    floorM.color.set(p.floor);
    wallBackM.color.set(p.wallBack);
    wallLeftM.color.set(p.wallLeft);
    trimM.color.set(p.trim);
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
  };
  applyTheme();

  // ---- NeetCode desk (standing desk + monitor with code) ----
  const desk = group(scene, -3, 0, -3.3);
  box(desk, 2.6, 0.08, 1.1, C.wood, 0, 1.02, 0);
  for (const [x, z] of [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]]) box(desk, 0.08, 1, 0.08, C.woodDark, x, 0.5, z);
  box(desk, 2.4, 0.06, 0.06, C.woodDark, 0, 0.3, -0.45);
  const monitor = (parent: Object3D, lines: [number, number, number][]) => {
    box(parent, 0.3, 0.03, 0.2, C.black, 0, 1.075, 0);
    box(parent, 0.06, 0.3, 0.05, C.black, 0, 1.22, -0.03);
    box(parent, 1.02, 0.62, 0.05, C.black, 0, 1.55, 0);
    const scr = put(parent, new BoxGeometry(0.94, 0.54, 0.01), flat(C.screen), 0, 1.55, 0.027);
    lines.forEach(([indent, len, color], i) => {
      const w = len * 0.08;
      put(scr, new BoxGeometry(w, 0.028, 0.006), flat(color), -0.41 + indent * 0.07 + w / 2, 0.21 - i * 0.065, 0.006);
    });
  };
  monitor(group(desk, 0.1, 0, -0.15), [
    [0, 5, C.teal],
    [1, 7, C.cream],
    [2, 4, C.gold],
    [2, 6, C.muted],
    [1, 3, C.teal],
    [2, 8, C.cream],
    [0, 2, C.muted],
  ]);
  box(desk, 0.7, 0.025, 0.22, C.black, 0.1, 1.075, 0.3); // keyboard
  box(desk, 0.1, 0.02, 0.16, C.black, 0.6, 1.07, 0.32); // mouse

  // ---- system design whiteboard ----
  const wb = group(scene, 0.9, 0, -3.9);
  box(wb, 2.5, 1.5, 0.06, C.frame, 0, 1.75, 0);
  const surf = box(wb, 2.38, 1.38, 0.02, C.board, 0, 1.75, 0.035);
  box(wb, 2.0, 0.05, 0.14, C.frame, 0, 1.0, 0.07); // marker tray
  box(wb, 0.16, 0.035, 0.035, C.red, -0.5, 1.04, 0.08);
  box(wb, 0.16, 0.035, 0.035, C.teal, -0.25, 1.04, 0.08);
  const node = (x: number, y: number, w: number, color: number) => box(surf, w, 0.22, 0.012, color, x, y, 0.012);
  const arrow = (x0: number, y0: number, x1: number, y1: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const a = Math.atan2(y1 - y0, x1 - x0);
    const shaft = box(surf, len - 0.06, 0.02, 0.008, C.black, (x0 + x1) / 2 - Math.cos(a) * 0.03, (y0 + y1) / 2 - Math.sin(a) * 0.03, 0.012);
    shaft.rotation.z = a;
    const head = put(surf, new ConeGeometry(0.04, 0.08, 3), C.black, x1 - Math.cos(a) * 0.04, y1 - Math.sin(a) * 0.04, 0.012);
    head.rotation.z = a - Math.PI / 2;
  };
  node(-0.85, 0.3, 0.32, C.muted); // client
  node(-0.2, 0.3, 0.3, C.teal); // load balancer
  node(0.5, 0.45, 0.34, C.gold); // app servers
  node(0.5, 0.12, 0.34, C.gold);
  node(0.5, -0.35, 0.36, C.teal); // database
  node(-0.5, -0.35, 0.3, C.rust); // cache
  arrow(-0.69, 0.3, -0.35, 0.3);
  arrow(-0.05, 0.33, 0.33, 0.45);
  arrow(-0.05, 0.27, 0.33, 0.12);
  arrow(0.5, 0.0, 0.5, -0.24);
  arrow(0.32, -0.35, -0.35, -0.35);

  // ---- warm-up corner: cork board of flashcards + armchair ----
  const corner = group(scene, -4.97, 0, 0.6);
  box(corner, 0.05, 1.05, 1.65, C.woodDark, 0, 1.65, 0);
  const cork = box(corner, 0.03, 0.95, 1.55, C.cork, 0.03, 1.65, 0);
  const cards: [number, number, number, number][] = [
    [-0.5, 0.2, C.cream, 0.08],
    [-0.05, 0.25, C.gold, -0.06],
    [0.42, 0.18, C.cream, 0.04],
    [-0.35, -0.2, C.teal, -0.1],
    [0.15, -0.18, C.cream, 0.1],
    [0.55, -0.22, C.gold, -0.04],
  ];
  for (const [z, y, color, r] of cards) {
    const card = box(cork, 0.012, 0.24, 0.34, color, 0.02, y, z);
    card.rotation.x = r;
    box(card, 0.02, 0.035, 0.035, C.red, 0.01, 0.09, 0);
    box(card, 0.004, 0.02, 0.22, C.muted, 0.008, 0, 0); // a line of text
  }
  const chair = group(scene, -4.2, 0, 2.1, Math.PI / 2);
  box(chair, 1.1, 0.4, 0.9, C.rust, 0, 0.25, 0);
  box(chair, 0.9, 0.14, 0.75, C.rust, 0, 0.5, 0.05);
  box(chair, 1.1, 0.75, 0.22, C.rust, 0, 0.75, -0.38);
  for (const s of [-1, 1]) box(chair, 0.18, 0.32, 0.9, C.rust, s * 0.5, 0.6, 0);
  for (const [x, z] of [[-0.45, -0.35], [0.45, -0.35], [-0.45, 0.35], [0.45, 0.35]]) box(chair, 0.06, 0.06, 0.06, C.woodDark, x, 0.03, z);

  // ---- trophy shelf ----
  const shelf = group(scene, 3.6, 0, -3.65);
  box(shelf, 1.8, 2.0, 0.06, C.woodDark, 0, 1.0, -0.3);
  for (const s of [-1, 1]) box(shelf, 0.06, 2.0, 0.66, C.woodDark, s * 0.9, 1.0, 0);
  for (const y of [0.05, 0.62, 1.32, 1.97]) box(shelf, 1.86, 0.06, 0.66, C.wood, 0, y, 0);
  const cups: Group[] = [];
  const plinthM = std(C.plinth);
  const goldM = std(C.gold, 0.18);
  for (let i = 0; i < TROPHY_SLOTS; i++) {
    const row = i < 3 ? 1.35 : 0.65;
    const x = ((i % 3) - 1) * 0.55;
    box(shelf, 0.34, 0.08, 0.3, plinthM, x, row + 0.04, 0.05);
    const cup = group(shelf, x, row + 0.08, 0.05);
    box(cup, 0.16, 0.05, 0.16, goldM, 0, 0.025, 0);
    cyl(cup, 0.025, 0.035, 0.1, goldM, 0, 0.1, 0, 6);
    cyl(cup, 0.12, 0.05, 0.18, goldM, 0, 0.24, 0, 8);
    for (const s of [-1, 1]) box(cup, 0.04, 0.1, 0.03, goldM, s * 0.13, 0.25, 0);
    cups.push(cup);
  }

  // ---- decor unlocked by level ----
  const decor = {} as Record<DecorId, Group>;
  let g = (decor.mug = group(scene, -4.0, 1.06, -3.05));
  cyl(g, 0.07, 0.06, 0.14, C.rust, 0, 0.07, 0);
  box(g, 0.03, 0.08, 0.03, C.rust, 0.08, 0.07, 0);

  g = decor.plant = group(scene, 4.65, 0, -3.6);
  cyl(g, 0.28, 0.2, 0.5, C.pot, 0, 0.25, 0, 7);
  put(g, new IcosahedronGeometry(0.42, 0), C.leaf, 0, 0.85, 0);
  put(g, new IcosahedronGeometry(0.3, 0), C.leafDark, 0.12, 1.2, 0.05);
  put(g, new IcosahedronGeometry(0.22, 0), C.leaf, -0.1, 1.45, -0.05);

  g = decor.monitor2 = group(scene, -2.0, 0, -3.35, -0.4);
  monitor(g, [
    [0, 3, C.gold],
    [0, 9, C.muted],
    [1, 6, C.teal],
    [1, 4, C.teal],
    [1, 7, C.teal],
    [0, 9, C.muted],
    [0, 5, C.gold],
  ]);

  g = decor.window = group(scene, -3, 2.38, -3.98);
  box(g, 1.6, 0.85, 0.06, trimM, 0, 0, 0);
  box(g, 1.46, 0.71, 0.02, flat(C.night), 0, 0, 0.03);
  put(g, new CircleGeometry(0.1, 10), flat(C.gold), 0.45, 0.15, 0.045);
  for (const [x, y] of [[-0.5, 0.2], [-0.2, -0.1], [0.1, 0.22], [0.55, -0.2], [-0.6, -0.22]]) box(g, 0.025, 0.025, 0.01, flat(C.cream), x, y, 0.045);
  box(g, 0.04, 0.71, 0.04, trimM, 0, 0, 0.04);
  box(g, 1.46, 0.04, 0.04, trimM, 0, 0, 0.04);
  box(g, 1.7, 0.06, 0.16, trimM, 0, -0.45, 0.06); // sill

  g = decor.poster = group(scene, -1.05, 1.95, -3.98);
  box(g, 0.8, 1.05, 0.03, C.cream, 0, 0, 0);
  box(g, 0.64, 0.3, 0.01, C.teal, 0, 0.28, 0.02);
  put(g, new CircleGeometry(0.12, 8), std(C.gold), 0, -0.1, 0.025);
  box(g, 0.5, 0.04, 0.01, C.muted, 0, -0.33, 0.02);
  box(g, 0.36, 0.04, 0.01, C.muted, 0, -0.41, 0.02);

  g = decor.lamp = group(scene, -4.5, 0, 3.0);
  cyl(g, 0.22, 0.25, 0.05, C.black, 0, 0.025, 0);
  cyl(g, 0.025, 0.025, 1.6, C.black, 0, 0.8, 0, 6);
  const shade = put(g, new ConeGeometry(0.32, 0.36, 8, 1, true), std(C.gold, 0.6), 0, 1.7, 0);
  shade.castShadow = false;
  const lampLight = new PointLight(0xffc98a, 6, 6, 1.6);
  lampLight.position.set(0, 1.5, 0);
  g.add(lampLight);

  g = decor.rug = group(scene, 0.4, 0, 0.6);
  box(g, 4.2, 0.02, 2.6, C.rug, 0, 0.01, 0).castShadow = false;
  box(g, 3.8, 0.022, 2.2, C.rugInner, 0, 0.012, 0).castShadow = false;

  g = decor.bookshelf = group(scene, -4.72, 0, -1.6, Math.PI / 2);
  box(g, 1.8, 2.0, 0.06, C.woodDark, 0, 1.0, -0.25);
  for (const s of [-1, 1]) box(g, 0.06, 2.0, 0.55, C.woodDark, s * 0.9, 1.0, 0);
  const bookColors = [C.teal, C.gold, C.rust, C.cream, C.muted, C.leaf];
  for (const [r, y] of [0.05, 0.7, 1.35, 1.97].entries()) {
    box(g, 1.86, 0.06, 0.55, C.wood, 0, y, 0);
    if (r === 3) continue;
    let x = -0.8;
    for (let i = 0; x < 0.7; i++) {
      const w = 0.08 + ((i * 7 + r * 3) % 4) * 0.025;
      const h = 0.38 + ((i * 5 + r) % 3) * 0.06;
      box(g, w, h, 0.36, bookColors[(i + r * 2) % bookColors.length], x + w / 2, y + 0.03 + h / 2, 0.02);
      x += w + 0.015;
    }
  }

  // ---- station markers and click targets ----
  const rings = {} as Record<StationId, Mesh>;
  const hits: Mesh[] = [];
  const hitBox: Record<StationId, [number, number, number, number, number, number]> = {
    neetcode: [-3, 1, -2.9, 2.8, 2.4, 2.4],
    lesson: [0.6, 1.5, -3.3, 2.8, 3, 1.8],
    warmup: [-4.2, 1.2, 1.3, 1.8, 2.6, 3.4],
    trophies: [3.5, 1.1, -3.2, 2.2, 2.4, 1.8],
  };
  const hitM = new MeshBasicMaterial({ visible: false });
  mats.set(hitM.uuid, hitM);
  for (const id of STATION_IDS) {
    const { spot } = STATIONS[id];
    const ringM = new MeshBasicMaterial({ color: C.teal, transparent: true, opacity: 0, depthWrite: false });
    mats.set(ringM.uuid, ringM);
    const ring = put(scene, new RingGeometry(0.42, 0.52, 28), ringM, spot.x, 0.03, spot.z);
    ring.rotation.x = -Math.PI / 2;
    rings[id] = ring;
    const [x, y, z, w, h, d] = hitBox[id];
    const hit = put(scene, new BoxGeometry(w, h, d), hitM, x, y, z);
    hit.castShadow = hit.receiveShadow = false;
    hit.userData.station = id;
    hits.push(hit);
  }

  // ---- character ----
  const me = group(scene);
  const body = group(me); // bobs; legs stay planted
  const blob = put(me, new CircleGeometry(0.34, 12), flat(0x000000, 0.25), 0, 0.015, 0);
  blob.rotation.x = -Math.PI / 2;
  const limb = (parent: Object3D, x: number, y: number, w: number, len: number, color: number, foot?: number) => {
    const pivot = group(parent, x, y, 0);
    box(pivot, w, len, w + 0.02, color, 0, -len / 2, 0);
    if (foot !== undefined) box(pivot, w + 0.02, 0.08, w + 0.12, foot, 0, -len + 0.04, 0.04);
    return pivot;
  };
  const legL = limb(me, -0.12, 0.78, 0.16, 0.78, C.pants, C.black);
  const legR = limb(me, 0.12, 0.78, 0.16, 0.78, C.pants, C.black);
  box(body, 0.5, 0.62, 0.3, C.shirt, 0, 1.1, 0);
  box(body, 0.52, 0.12, 0.32, C.pants, 0, 0.78, 0); // belt line
  const armL = limb(body, -0.32, 1.36, 0.13, 0.58, C.shirt);
  const armR = limb(body, 0.32, 1.36, 0.13, 0.58, C.shirt);
  for (const a of [armL, armR]) box(a, 0.12, 0.1, 0.12, C.skin, 0, -0.6, 0); // hands
  const head = group(body, 0, 1.6, 0);
  box(head, 0.4, 0.4, 0.38, C.skin, 0, 0.12, 0);
  box(head, 0.44, 0.12, 0.42, C.hair, 0, 0.35, -0.01);
  box(head, 0.44, 0.3, 0.1, C.hair, 0, 0.2, -0.17);
  for (const s of [-1, 1]) box(head, 0.06, 0.07, 0.02, C.black, s * 0.09, 0.14, 0.195);
  box(head, 0.12, 0.025, 0.02, C.rust, 0, 0.03, 0.195);

  // ---- character state ----
  let at: StationId | null = null;
  let pos: Pt = nodePoint(IDLE_NODE);
  let heading = 0.6;
  let targetHeading = heading;
  type Walking = { walk: Walk; d: number; len: number; speed: number; to: StationId; done: () => void };
  let walking: Walking | null = null;
  let phase = 0;
  let clock = 0;
  const pose = { armL: 0, armR: 0, legL: 0, legR: 0 };

  const place = (s: StationId | null) => {
    at = s;
    pos = s ? STATIONS[s].spot : nodePoint(IDLE_NODE);
    heading = targetHeading = s ? faceOf(s) : 0.6;
  };

  const shortest = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

  function targetPose(): typeof pose {
    if (walking) {
      const s = Math.sin(phase);
      return { legL: s * 0.7, legR: -s * 0.7, armL: -s * 0.6, armR: s * 0.6 };
    }
    const still = reducedMotion();
    const t = still ? 0 : clock;
    switch (at) {
      case "neetcode":
        return { legL: 0, legR: 0, armL: -1.15 + Math.sin(t * 17) * 0.06, armR: -1.15 + Math.sin(t * 17 + 2) * 0.06 };
      case "lesson":
        return { legL: 0, legR: 0, armL: 0.05, armR: -2.5 + Math.sin(t * 2.2) * 0.12 };
      case "warmup":
        return { legL: 0, legR: 0, armL: 0.05, armR: -1.3 + Math.sin(t * 1.5) * 0.05 };
      case "trophies":
        return { legL: 0, legR: 0, armL: 0.35, armR: 0.35 };
      default:
        return { legL: 0, legR: 0, armL: Math.sin(t * 1.4) * 0.06, armR: -Math.sin(t * 1.4) * 0.06 };
    }
  }

  function step(dt: number) {
    clock += dt;
    if (walking) {
      walking.d = Math.min(walking.len, walking.d + walking.speed * dt);
      const p = pointAlong(walking.walk.points, walking.d);
      pos = p.pos;
      targetHeading = p.heading;
      phase += dt * walking.speed * 3.4;
      if (walking.d >= walking.len) arrive();
    }
    heading += shortest(targetHeading - heading) * Math.min(1, dt * 12);
    const tp = targetPose();
    const k = reducedMotion() ? 1 : Math.min(1, dt * 12);
    for (const key of Object.keys(pose) as (keyof typeof pose)[]) pose[key] += (tp[key] - pose[key]) * k;
    applyCharacter();
  }

  function applyCharacter() {
    me.position.set(pos.x, 0, pos.z);
    me.rotation.y = heading;
    legL.rotation.x = pose.legL;
    legR.rotation.x = pose.legR;
    armL.rotation.x = pose.armL;
    armR.rotation.x = pose.armR;
    body.position.y = walking ? Math.abs(Math.sin(phase)) * 0.05 : reducedMotion() ? 0 : Math.sin(clock * 2.2) * 0.015;
    head.rotation.z = !walking && at === "warmup" && !reducedMotion() ? Math.sin(clock * 0.9) * 0.08 : 0;
  }

  function arrive() {
    if (!walking) return;
    const { to, done } = walking;
    walking = null;
    place(to);
    heading = faceOf(to);
    applyCharacter();
    refreshRings();
    done();
  }

  // ---- markers ----
  let props: OfficeProps = { level: 1, badges: 0, active: null, doneToday: {} };
  let hovered: StationId | null = null;
  function refreshRings() {
    for (const id of STATION_IDS) {
      const m = rings[id].material as MeshBasicMaterial;
      const lit = id === hovered || id === walking?.to || (!walking && id === props.active);
      m.color.set(props.doneToday[id] && !lit ? C.gold : C.teal);
      m.opacity = lit ? 0.85 : props.doneToday[id] ? 0.45 : 0;
    }
  }

  // ---- camera: fixed 3/4 view, gentle drag orbit, ctrl+wheel zoom ----
  const target = new Vector3(0, 0.8, -0.9);
  const AZ0 = 0.62;
  const POL0 = 1.0;
  let az = AZ0;
  let pol = POL0;
  let zoom = 1;
  let fitRadius = 16;
  const placeCamera = () => {
    const r = fitRadius * zoom;
    camera.position.set(
      target.x + r * Math.sin(pol) * Math.sin(az),
      target.y + r * Math.cos(pol),
      target.z + r * Math.sin(pol) * Math.cos(az),
    );
    camera.lookAt(target);
  };

  const wrap = canvas.parentElement!;
  const resize = () => {
    const w = Math.max(1, wrap.clientWidth);
    const h = Math.max(1, wrap.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the room (about 11 x 7.5 units on screen) at any aspect ratio.
    const tanV = Math.tan((camera.fov * Math.PI) / 360);
    fitRadius = Math.max(3.6 / tanV, 6 / (tanV * camera.aspect));
    camera.updateProjectionMatrix();
    placeCamera();
    invalidate();
  };

  // ---- picking ----
  const ray = new Raycaster();
  const ndc = new Vector2();
  const pick = (e: PointerEvent): StationId | null => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(hits, false)[0];
    return (hit?.object.userData.station as StationId | undefined) ?? null;
  };

  let down: { id: number; x: number; y: number; az: number; pol: number; dragging: boolean; touch: boolean } | null = null;
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, az, pol, dragging: false, touch: e.pointerType !== "mouse" };
  };
  const onMove = (e: PointerEvent) => {
    if (down && e.pointerId === down.id) {
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      if (!down.dragging && Math.hypot(dx, dy) > 5) {
        down.dragging = true;
        canvas.setPointerCapture?.(e.pointerId);
      }
      if (down.dragging) {
        az = Math.min(AZ0 + 0.55, Math.max(AZ0 - 0.55, down.az - dx * 0.006));
        if (!down.touch) pol = Math.min(1.2, Math.max(0.78, down.pol - dy * 0.004)); // touch: vertical swipes scroll the page
        placeCamera();
        invalidate();
      }
      return;
    }
    if (e.pointerType === "mouse") {
      const h = pick(e);
      canvas.style.cursor = h ? "pointer" : "grab";
      if (h !== hovered) {
        hovered = h;
        refreshRings();
        invalidate();
      }
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const wasDrag = down.dragging;
    down = null;
    if (!wasDrag) {
      const s = pick(e);
      if (s) events.onPick(s);
    }
  };
  const onCancel = () => {
    down = null;
  };
  const onLeave = () => {
    if (hovered) {
      hovered = null;
      refreshRings();
      invalidate();
    }
  };
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey) return; // plain wheel scrolls the page
    e.preventDefault();
    zoom = Math.min(1.25, Math.max(0.72, zoom * Math.exp(e.deltaY * 0.002)));
    placeCamera();
    invalidate();
  };
  canvas.style.touchAction = "pan-y";
  canvas.style.cursor = "grab";
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  // ---- loop: runs only while on screen and the tab is visible ----
  let raf = 0;
  let last = 0;
  let onScreen = true;
  let disposed = false;
  const canRun = () => !disposed && onScreen && !document.hidden;
  function frame(now: number) {
    raf = 0;
    if (!canRun()) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    step(dt);
    renderer.render(scene, camera);
    if (walking || !reducedMotion()) schedule();
    else last = 0;
  }
  function schedule() {
    if (!raf && canRun()) raf = requestAnimationFrame(frame);
  }
  function invalidate() {
    schedule();
  }
  const pause = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    arrive(); // a walk nobody can see finishes at once
  };

  const io =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          onScreen = entries.at(-1)?.isIntersecting ?? true;
          if (onScreen) schedule();
          else pause();
        })
      : null;
  io?.observe(canvas);
  const onVisibility = () => (document.hidden ? pause() : schedule());
  document.addEventListener("visibilitychange", onVisibility);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  ro?.observe(wrap);
  const mo = new MutationObserver(() => {
    applyTheme();
    invalidate();
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const onLost = (e: Event) => {
    e.preventDefault();
    events.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  resize();

  // True when floor point p, at chest height, is inside the browser viewport (not scrolled away).
  const probe = new Vector3();
  const inView = (p: Pt) => {
    camera.updateMatrixWorld(); // project() reads matrixWorldInverse, refreshed only by render()
    probe.set(p.x, 0.9, p.z).project(camera);
    const r = canvas.getBoundingClientRect();
    const x = r.left + ((probe.x + 1) / 2) * r.width;
    const y = r.top + ((1 - probe.y) / 2) * r.height;
    return x >= 0 && x <= window.innerWidth && y >= 0 && y <= window.innerHeight;
  };

  return {
    update(p) {
      const placeChanged = p.active !== props.active;
      props = p;
      const show = decorFor(p.level);
      for (const id of Object.keys(decor) as DecorId[]) decor[id].visible = show.has(id);
      lampLight.visible = show.has("lamp");
      const n = trophyCount(p.badges);
      cups.forEach((c, i) => (c.visible = i < n));
      if (placeChanged && !walking) place(p.active);
      if (!walking) applyCharacter();
      refreshRings();
      invalidate();
    },
    walkTo(to, done) {
      if (!walking && at === to) return done();
      if (!canRun() || reducedMotion()) {
        walking = null;
        place(to);
        applyCharacter();
        refreshRings();
        invalidate();
        return done();
      }
      const walk = walking ? replan(walking.walk, walking.d, to) : planWalk(at ?? { pos, next: IDLE_NODE }, to);
      const len = pathLength(walk.points);
      walking = { walk, d: 0, len, speed: walkSpeed(len), to, done };
      at = null;
      refreshRings();
      invalidate();
    },
    canWalk(to) {
      return canRun() && !reducedMotion() && (walking !== null || at !== to) && inView(pos) && inView(STATIONS[to].spot);
    },
    dispose() {
      disposed = true;
      walking = null;
      if (raf) cancelAnimationFrame(raf);
      io?.disconnect();
      ro?.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      for (const m of mats.values()) m.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

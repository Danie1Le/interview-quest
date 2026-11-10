import type { StorageLike } from "../src/logic/storage";

/** In-memory localStorage. `failGet` / `failSet` make those calls throw, like blocked storage or a full quota. */
export class FakeStorage implements StorageLike {
  map = new Map<string, string>();
  failGet = false;
  failSet = false;

  constructor(init: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(init)) this.map.set(k, v);
  }
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    if (this.failGet) throw new Error("SecurityError");
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.failSet) throw new Error("QuotaExceededError");
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  keys(prefix = "") {
    return [...this.map.keys()].filter((k) => k.startsWith(prefix));
  }
}

/** A v1 state shaped like app/game.js seed() after some use, with XP fields that v2 ignores. */
export function v1State(): Record<string, unknown> {
  return {
    solved: {
      p1: { "duplicate-integer": "before", "is-anagram": "before", "binary-tree-from-preorder-and-inorder-traversal": "2026-11-09", "implement-prefix-tree": "2026-11-10" },
      p2: { "binary-search": "2026-11-11" },
    },
    shaky: { "implement-prefix-tree": true },
    reviews: [{ slug: "implement-prefix-tree", date: "2026-11-12" }],
    sd: { "w1-0": "2026-11-09" },
    timer: { "2026-11-09": 45 },
    longest: 3,
    early: null,
    owl: "2026-11-10",
    timerStart: null,
    achievements: { "first-solve": "2026-11-09" },
    lastLevel: 2,
    lastExport: "2026-11-10",
  };
}

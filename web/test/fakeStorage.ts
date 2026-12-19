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

/** `v1State().solved` as one solve per problem, the way it carries over (ADR 0005). */
export const V1_SOLVED = {
  "duplicate-integer": "before",
  "is-anagram": "before",
  "anagram-groups": "2030-01-01",
  "two-integer-sum": "2030-01-02",
  "binary-search": "2030-01-03",
};

/** A v1 state shaped like app/game.js seed() after some use, with XP fields that v2 ignores. */
export function v1State(): Record<string, unknown> {
  return {
    solved: {
      p1: { "duplicate-integer": "before", "is-anagram": "before", "anagram-groups": "2030-01-01", "two-integer-sum": "2030-01-02" },
      p2: { "binary-search": "2030-01-03" },
    },
    shaky: { "two-integer-sum": true },
    reviews: [{ slug: "two-integer-sum", date: "2030-01-04" }],
    sd: { "w1-0": "2030-01-01" },
    timer: { "2030-01-01": 45 },
    longest: 3,
    early: null,
    owl: "2030-01-02",
    timerStart: null,
    achievements: { "first-solve": "2030-01-01" },
    lastLevel: 2,
    lastExport: "2030-01-02",
  };
}

// @vitest-environment jsdom
// Backup's Restore button, and what the Import and Reset confirms say.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { STEPS } from "../src/content/videos";
import { PROBLEMS } from "../src/data/neetcode";
import { IMPORT_REFUSED, RESTORE_REFUSED, RESTORE_UNREADABLE, safetyCopyKeys } from "../src/logic/backup";
import { SAFETY_PREFIX, STORAGE_KEY, seed, type StateV2 } from "../src/logic/state";
import { createStore, type Store } from "../src/logic/store";
import { BOARDS_KEY } from "../src/logic/whiteboard";
import { Backup } from "../src/screens/Backup";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage, v1State } from "./fakeStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
HTMLDialogElement.prototype.showModal = function () {
  this.open = true; // missing in jsdom
};

let host: HTMLDivElement;
let root: Root;
let st: FakeStorage;
let store: Store;

/** Progress with this many Steps ticked and problems solved. */
const progress = (steps: number, solved: number): Partial<StateV2> => ({
  start: "2026-11-02",
  videos: Object.fromEntries(STEPS.slice(0, steps).map((s) => [s.id, "2026-11-02"])),
  solved: Object.fromEntries(PROBLEMS.slice(0, solved).map((p) => [p.slug, "2026-11-03"])),
});
const counts = () => {
  const { videos, solved } = store.getSnapshot().state;
  return [Object.keys(videos).length, Object.keys(solved).length];
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 16, 12));
  st = new FakeStorage();
  store = createStore(st);
  store.update((s) => ({ ...s, ...progress(3, 5) }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Backup) })));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const dialog = () => host.querySelector("dialog");
const button = (label: string, within: Element = host) => [...within.querySelectorAll("button")].find((b) => b.textContent === label);
const press = (b: HTMLButtonElement | undefined) => {
  act(() => b!.click());
  act(() => vi.advanceTimersByTime(1)); // focus comes back to the button after the dialog closes
};
/** The confirm's rows, for example ["Steps ticked", "3", "7"]. */
const rows = () => [...dialog()!.querySelectorAll("tbody tr")].map((r) => [...r.children].map((c) => c.textContent));

/** Pick a file with this content for Import. */
const choose = async (content: unknown) => {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
  const text = JSON.stringify(content);
  Object.defineProperty(input, "files", { configurable: true, value: [{ name: "progress.json", size: text.length, text: async () => text }] });
  await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
};

describe("Restore safety copy", () => {
  it("is offered only when there is a safety copy", () => {
    expect(button("Restore safety copy")).toBeUndefined();
    act(() => void store.reset());
    expect(button("Restore safety copy")).toBeDefined();
  });

  it("asks first with the date and the counts; Cancel changes nothing", () => {
    act(() => void store.reset());
    press(button("Restore safety copy"));
    expect(dialog()!.textContent).toContain("the safety copy from Monday 16 November?");
    expect(dialog()!.textContent).toContain("Drawings aren't in safety copies");
    expect(rows()).toEqual([
      ["Steps ticked", "0", "3"],
      ["Problems solved", "0", "5"],
    ]);
    const before = new Map(st.map);
    press(button("Cancel", dialog()!));
    expect(dialog()).toBeNull();
    expect(st.map).toEqual(before);
    expect(document.activeElement).toBe(button("Restore safety copy"));
  });

  it("restores, keeps what it replaced, and can go back", () => {
    act(() => void store.reset());
    for (const expected of [[3, 5], [0, 0]]) {
      act(() => vi.advanceTimersByTime(1000));
      press(button("Restore safety copy"));
      press(button("Restore", dialog()!));
      expect(counts()).toEqual(expected);
      expect(host.querySelector('[role="status"]')!.textContent).toContain("Restored the safety copy.");
      expect(document.activeElement).toBe(button("Restore safety copy"));
    }
    expect(safetyCopyKeys(st)).toHaveLength(1);
  });

  it("says so and restores nothing when the current progress cannot be kept", () => {
    act(() => void store.reset());
    press(button("Restore safety copy"));
    st.failSet = true;
    press(button("Restore", dialog()!));
    expect(host.querySelector('[role="alert"]')!.textContent).toBe(RESTORE_REFUSED);
    expect(counts()).toEqual([0, 0]);
  });

  it("says so when the restored progress cannot be saved, and still offers the same copy", () => {
    act(() => void store.reset());
    const setItem = st.setItem.bind(st);
    st.setItem = (k, v) => {
      if (k === STORAGE_KEY) throw new Error("QuotaExceededError");
      setItem(k, v);
    };
    press(button("Restore safety copy"));
    press(button("Restore", dialog()!));
    expect(host.querySelector('[role="alert"]')!.textContent).toBe(RESTORE_REFUSED);
    expect(counts()).toEqual([0, 0]);
    press(button("Restore safety copy"));
    expect(rows()).toEqual([
      ["Steps ticked", "0", "3"],
      ["Problems solved", "0", "5"],
    ]);
  });

  it("gives no date for a copy made while the clock was ahead", () => {
    st.map.set(`${SAFETY_PREFIX}reset-${new Date(2027, 10, 16, 12).getTime()}`, JSON.stringify(seed()));
    act(() => store.update((s) => ({ ...s, list: "nc75" }))); // renders the button
    press(button("Restore safety copy"));
    expect(dialog()!.textContent).toContain("Replace your current progress with the newest safety copy?");
  });

  it("says so when the copy cannot be read", () => {
    act(() => void store.reset());
    st.map.set(safetyCopyKeys(st)[0], "{junk");
    press(button("Restore safety copy"));
    expect(dialog()).toBeNull();
    expect(host.querySelector('[role="alert"]')!.textContent).toBe(RESTORE_UNREADABLE);
  });
});

it("the Reset warning says drawings go too and that the safety copy leaves them out", () => {
  press(button("Reset progress"));
  expect(dialog()!.textContent).toContain("delete all your drawings");
  expect(dialog()!.textContent).toContain("A safety copy of your progress is kept, but it doesn't include drawings.");
});

it("Reset asks again when no safety copy can be kept, and only a second confirm resets", () => {
  st.failSet = true;
  const ask = () => {
    press(button("Reset progress"));
    press(button("Reset", dialog()!));
    expect(dialog()!.textContent).toContain("No safety copy could be kept");
    expect(dialog()!.textContent).toContain("This can't be undone. To keep them, cancel and export first.");
    expect(document.activeElement).toBe(button("Cancel", dialog()!));
    expect(counts()).toEqual([3, 5]);
  };
  ask();
  press(button("Cancel", dialog()!));
  expect(dialog()).toBeNull();
  expect(counts()).toEqual([3, 5]);

  ask();
  press(button("Reset without a copy", dialog()!)); // too soon: a double click on the first confirm
  expect(counts()).toEqual([3, 5]);
  act(() => vi.advanceTimersByTime(500));
  press(button("Reset without a copy", dialog()!));
  expect(dialog()).toBeNull();
  expect(counts()).toEqual([0, 0]);
});

describe("Import with full storage", () => {
  const drawings = { free: [{ id: "a", kind: "rect", x: 10, y: 20, w: 100, h: 50 }] };
  /** Writes fail for the keys that `full` picks. */
  const fill = (full: (key: string) => boolean) => {
    const setItem = st.setItem.bind(st);
    st.setItem = (k, v) => {
      if (full(k)) throw new Error("QuotaExceededError");
      setItem(k, v);
    };
  };

  it.each<[string, () => unknown, string, number[]]>([
    ["v2", () => ({ ...seed(), ...progress(7, 20) }), "the file replaces your progress without a safety copy.", [7, 20]],
    ["v2 with drawings", () => ({ ...seed(), ...progress(7, 20), boards: drawings }), "the file replaces your progress, and your drawings on the same Boards, without a safety copy.", [7, 20]],
    ["v1", v1State, "the file replaces your NeetCode progress without a safety copy.", [3, 5]],
  ])("a %s file: asks again when no safety copy can be kept, and only a second confirm imports", async (_kind, file, warning, after) => {
    fill((k) => k.startsWith(SAFETY_PREFIX));
    const before = store.getSnapshot();
    const ask = async () => {
      await choose(file());
      press(button("Import", dialog()!));
      expect(dialog()?.textContent).toContain("No safety copy could be kept");
      expect(dialog()!.textContent).toContain(warning);
      expect(document.activeElement).toBe(button("Cancel", dialog()!));
      expect(store.getSnapshot()).toBe(before);
    };
    await ask();
    press(button("Cancel", dialog()!));
    expect(dialog()).toBeNull();
    expect(store.getSnapshot()).toBe(before);
    expect(document.activeElement).toBe(button("Import"));

    await ask();
    press(button("Import without a copy", dialog()!)); // too soon: a double click on the first confirm
    expect(store.getSnapshot()).toBe(before);
    act(() => vi.advanceTimersByTime(500));
    press(button("Import without a copy", dialog()!));
    expect(dialog()).toBeNull();
    expect(store.getSnapshot()).not.toBe(before);
    expect(counts()).toEqual(after);
    expect(host.querySelector('[role="alert"]')!.textContent).toContain("Could not keep a safety copy.");
  });

  it.each([
    ["the progress", STORAGE_KEY],
    ["the drawings", BOARDS_KEY],
  ])("asks again when %s cannot be saved next to a safety copy, then says that nothing was imported", async (_what, key) => {
    fill((k) => k === key);
    await choose({ ...seed(), ...progress(7, 20), boards: drawings });
    press(button("Import", dialog()!));
    expect(dialog()?.textContent).toContain("No safety copy could be kept");
    expect(safetyCopyKeys(st)).toEqual([]);
    act(() => vi.advanceTimersByTime(500));
    press(button("Import without a copy", dialog()!));
    expect(dialog()).toBeNull();
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(IMPORT_REFUSED);
    expect(counts()).toEqual([3, 5]);
    expect(document.activeElement).toBe(button("Import"));
  });
});

it("Import with storage off says at once that nothing was imported, without a second question", async () => {
  store = createStore(null);
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Backup) })));
  await choose({ ...seed(), ...progress(7, 20) });
  press(button("Import", dialog()!));
  expect(dialog()).toBeNull();
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(IMPORT_REFUSED);
  expect(counts()).toEqual([0, 0]);
});

describe("the Import confirm shows Steps and solved problems now, next to those in the file", () => {
  it("a v2 file", async () => {
    await choose({ ...seed(), ...progress(7, 20) });
    expect([...dialog()!.querySelectorAll("thead th")].map((h) => h.textContent)).toEqual(["Now", "In the file"]);
    expect(rows()).toEqual([
      ["Steps ticked", "3", "7"],
      ["Problems solved", "5", "20"],
    ]);
  });

  it("a file with drawings says they replace yours and are not in the safety copy; one without says nothing", async () => {
    const warning = "Drawings in the file replace yours on the same Boards, and the safety copy doesn't include drawings.";
    await choose({ ...seed(), boards: { free: [{ id: "a", kind: "rect", x: 10, y: 20, w: 100, h: 50 }] } });
    expect(dialog()!.textContent).toContain(warning);
    for (const file of [seed(), { ...seed(), boards: {} }, v1State()]) {
      press(button("Cancel", dialog()!));
      await choose(file);
      expect(dialog()!.textContent).not.toContain(warning);
    }
  });

  it("a v1 file has no Steps", async () => {
    await choose(v1State());
    expect(rows()).toEqual([
      ["Steps ticked", "3", "None, yours stay"],
      ["Problems solved", "5", "5"],
    ]);
  });
});

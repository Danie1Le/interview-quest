import { describe, expect, it } from "vitest";
import { needsBackupReminder } from "../src/logic/reminder";
import { done, state } from "./session";

const solvedOn = (day: string) => ({ p1: { "is-anagram": day }, p2: {} });

describe("needsBackupReminder (spec 6.7 examples)", () => {
  it("last export Mon 11-09 → shows from Tue 11-17", () => {
    const s = state({ lastExport: "2026-11-09", solved: solvedOn("2026-11-01") });
    expect(needsBackupReminder(s, "2026-11-16")).toBe(false);
    expect(needsBackupReminder(s, "2026-11-17")).toBe(true);
  });

  it("never exported, first solve 11-09 → shows from Mon 11-16", () => {
    const s = state({ solved: solvedOn("2026-11-09") });
    expect(needsBackupReminder(s, "2026-11-15")).toBe(false);
    expect(needsBackupReminder(s, "2026-11-16")).toBe(true);
  });

  it("never exported, solve 11-09 and a Shaky review 11-05 (the oldest) → shows from Thu 11-12", () => {
    const s = state({ solved: solvedOn("2026-11-09"), reviews: [{ slug: "is-anagram", date: "2026-11-05" }] });
    expect(needsBackupReminder(s, "2026-11-11")).toBe(false);
    expect(needsBackupReminder(s, "2026-11-12")).toBe(true);
  });

  it("a Lesson finish counts as a dated thing", () => {
    const s = state({ lessons: done(["dns", "2026-11-02"]), solved: solvedOn("2026-11-09") });
    expect(needsBackupReminder(s, "2026-11-09")).toBe(true);
  });

  it("nothing dated yet (seed, \"before\" only) → false", () => {
    expect(needsBackupReminder(state(), "2027-01-01")).toBe(false);
  });

  it("a recent export wins over old activity", () => {
    const s = state({ lastExport: "2026-11-15", solved: solvedOn("2026-10-01") });
    expect(needsBackupReminder(s, "2026-11-16")).toBe(false);
  });
});

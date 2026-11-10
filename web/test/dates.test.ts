import { afterAll, describe, expect, it } from "vitest";
import { addDays, dayOf, daysBetween, isDay, isStudyDay, weekday } from "../src/logic/dates";

// Run under a zone with DST so a 23- or 25-hour day would show up as an off-by-one.
const oldTz = process.env.TZ;
process.env.TZ = "America/New_York";
afterAll(() => {
  process.env.TZ = oldTz;
});

describe("dates", () => {
  it("addDays crosses month and year ends", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addDays("2026-11-09", 0)).toBe("2026-11-09");
    expect(addDays("2026-11-18", 1)).toBe("2026-11-19");
  });

  it("addDays and daysBetween cross DST changes", () => {
    // US DST 2026: starts Sun 03-08, ends Sun 11-01.
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
    expect(addDays("2026-03-09", -2)).toBe("2026-03-07");
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2026-11-01", 1)).toBe("2026-11-02");
    expect(addDays("2026-10-25", 14)).toBe("2026-11-08");
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
    expect(daysBetween("2026-11-09", "2026-12-14")).toBe(35);
    expect(daysBetween("2026-11-12", "2026-11-10")).toBe(-2);
  });

  it("dayOf reads the local calendar day, also on DST days", () => {
    expect(dayOf(new Date(2026, 2, 8, 0, 30))).toBe("2026-03-08");
    expect(dayOf(new Date(2026, 10, 1, 23, 59))).toBe("2026-11-01");
    expect(dayOf(new Date(2026, 10, 9))).toBe("2026-11-09");
  });

  it("weekday: 0 = Sunday", () => {
    expect(weekday("2026-11-09")).toBe(1); // Monday
    expect(weekday("2026-11-14")).toBe(6); // Saturday
    expect(weekday("2026-11-15")).toBe(0); // Sunday
    expect(weekday("2026-03-08")).toBe(0);
    expect(weekday("2026-12-14")).toBe(1);
    expect(isStudyDay("2026-11-15")).toBe(false);
    expect(isStudyDay("2026-11-14")).toBe(true);
  });

  it("isDay accepts only real YYYY-MM-DD dates", () => {
    expect(isDay("2026-11-09")).toBe(true);
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-02-29")).toBe(false);
    expect(isDay("2026-13-01")).toBe(false);
    expect(isDay("2026-11-9")).toBe(false);
    expect(isDay("2026-11-09T00:00")).toBe(false);
    expect(isDay(" 2026-11-09")).toBe(false);
    expect(isDay("before")).toBe(false);
    expect(isDay(20261109)).toBe(false);
    expect(isDay(null)).toBe(false);
  });
});

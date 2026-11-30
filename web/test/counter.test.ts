import { describe, expect, it } from "vitest";
import { COUNTER_KEY, countUrl, countVisit } from "../src/logic/counter";
import { FakeStorage } from "./fakeStorage";

const HOSTED = "https://danie1le.github.io/interview-quest/#/";
const CODE = "iq";

/** One page load: returns the count names sent. 2026-11-30 is a Monday (ISO week 2026-W49). */
function load(storage: FakeStorage, today = "2026-11-30", url = HOSTED, code = CODE): string[] {
  const sent: string[] = [];
  countVisit(url, today, storage, (name) => sent.push(name), code);
  return sent;
}

describe("countVisit", () => {
  it("first hosted visit sends new and this week's count", () => {
    expect(load(new FakeStorage())).toEqual(["new", "week-2026-W49"]);
  });

  it("local copy sends nothing and stores nothing", () => {
    for (const url of [
      "file:///C:/iq/web/dist/index.html#/",
      "http://localhost:5173/#/",
      "http://127.0.0.1:4173/",
      "http://[::1]:5173/",
    ]) {
      const s = new FakeStorage();
      expect(load(s, "2026-11-30", url)).toEqual([]);
      expect(s.map.size).toBe(0);
    }
  });

  it("empty site code sends nothing", () => {
    expect(load(new FakeStorage(), "2026-11-30", HOSTED, "")).toEqual([]);
  });

  it("?nocount sends nothing and stays opted out on later loads", () => {
    const s = new FakeStorage();
    expect(load(s, "2026-11-30", "https://danie1le.github.io/interview-quest/?nocount#/")).toEqual([]);
    expect(load(s, "2026-11-30")).toEqual([]);
    expect(load(s, "2026-12-14")).toEqual([]);
  });

  it("nocount inside the hash is not the query string, so it does not opt out", () => {
    expect(load(new FakeStorage(), "2026-11-30", `${HOSTED}?nocount`)).toEqual(["new", "week-2026-W49"]);
  });

  it("a second load in the same week sends nothing", () => {
    const s = new FakeStorage();
    load(s, "2026-11-30");
    expect(load(s, "2026-11-30")).toEqual([]);
    expect(load(s, "2026-12-06")).toEqual([]); // Sunday, same ISO week
  });

  it("a load in a new week sends only that week's count", () => {
    const s = new FakeStorage();
    load(s, "2026-12-02");
    expect(load(s, "2026-12-07")).toEqual(["week-2026-W50"]); // Monday, day 5
    expect(load(s, "2026-12-07")).toEqual([]);
  });

  it("day 6 after the first visit sends no return-7d, day 7 does", () => {
    const s = new FakeStorage();
    load(s, "2026-12-02"); // Wednesday
    expect(load(s, "2026-12-08")).toEqual(["week-2026-W50"]); // day 6, new week
    expect(load(s, "2026-12-09")).toEqual(["return-7d"]); // day 7, same week
  });

  it("return-7d is sent only once", () => {
    const s = new FakeStorage();
    load(s, "2026-11-30");
    expect(load(s, "2026-12-07")).toEqual(["week-2026-W50", "return-7d"]);
    expect(load(s, "2026-12-14")).toEqual(["week-2026-W51"]);
    expect(load(s, "2027-03-01")).toEqual(["week-2027-W09"]);
  });

  it("corrupt stored data is treated as a first visit", () => {
    for (const raw of ["{not json", "null", "[]", '{"first":"2026-02-30","week":"x","returned":false}', '{"first":"2026-11-01"}']) {
      const s = new FakeStorage({ [COUNTER_KEY]: raw });
      expect(load(s, "2026-11-30")).toEqual(["new", "week-2026-W49"]);
      expect(load(s, "2026-11-30")).toEqual([]);
    }
  });

  it("storage that throws or is missing never throws and sends nothing", () => {
    const failGet = new FakeStorage();
    failGet.failGet = true;
    const failSet = new FakeStorage();
    failSet.failSet = true;
    expect(load(failGet)).toEqual([]);
    expect(load(failSet)).toEqual([]);
    expect(() => countVisit(HOSTED, "2026-11-30", null, () => {}, CODE)).not.toThrow();
  });

  it("a send that throws, or a bad page URL, never throws out", () => {
    const s = new FakeStorage();
    expect(() => countVisit(HOSTED, "2026-11-30", s, () => { throw new Error("blocked"); }, CODE)).not.toThrow();
    expect(load(s, "2026-11-30")).toEqual([]); // recorded as sent when issued
    expect(() => countVisit("not a url", "2026-11-30", new FakeStorage(), () => {}, CODE)).not.toThrow();
  });

  it("ISO weeks at a year boundary get the right id", () => {
    expect(load(new FakeStorage(), "2024-12-30")).toEqual(["new", "week-2025-W01"]); // Monday of 2025-W01
    expect(load(new FakeStorage(), "2021-01-03")).toEqual(["new", "week-2020-W53"]); // Sunday of 2020-W53
    expect(load(new FakeStorage(), "2027-01-01")).toEqual(["new", "week-2026-W53"]); // Friday of 2026-W53
    expect(load(new FakeStorage(), "2027-01-04")).toEqual(["new", "week-2027-W01"]);
  });

  it("only the count name reaches send", () => {
    const args: unknown[][] = [];
    countVisit("https://danie1le.github.io/interview-quest/?ref=x#/lesson/3", "2026-11-30", new FakeStorage(), (...a: unknown[]) => args.push(a), CODE);
    expect(args).toEqual([["new"], ["week-2026-W49"]]);
  });
});

describe("countUrl", () => {
  it("is GoatCounter's no-JS count endpoint with only the event name and event flag", () => {
    expect(countUrl("iq", "new")).toBe("https://iq.goatcounter.com/count?p=new&e=1");
    expect(countUrl("iq", "week-2026-W49")).toBe("https://iq.goatcounter.com/count?p=week-2026-W49&e=1");
  });
});

// Anonymous counts on the hosted copy (spec #65): GoatCounter events `new`, `week-YYYY-Www`
// and `return-7d`, each sent at most once per browser per period. Nothing else is sent.
import { addDays, daysBetween, isDay, weekday, type Day } from "./dates";
import { isHostedCopy } from "./hosted";
import type { StorageLike } from "./storage";

/** The GoatCounter site code. Empty turns counting off; the owner fills it in after signing up. */
export const GOATCOUNTER_CODE = "";

/** What the counter has already sent from this browser. Kept out of Export. */
export const COUNTER_KEY = "interview-quest-v2-counter";
/** Set once by `?nocount`; that browser never sends again. Kept out of Export. */
const NOCOUNT_KEY = "interview-quest-v2-nocount";

interface CounterRecord {
  /** The first hosted visit; `return-7d` is due 7+ days after it. */
  first: Day;
  /** The last `week-YYYY-Www` sent. */
  week: string;
  /** Whether `return-7d` was sent. */
  returned: boolean;
}

/**
 * GoatCounter's no-JS count endpoint for one event (goatcounter.com/help/pixel, /help/events).
 * Only the event name `p` and the event flag `e` are sent.
 */
export function countUrl(code: string, name: string): string {
  return `https://${code}.goatcounter.com/count?p=${encodeURIComponent(name)}&e=1`;
}

/** ISO week id of `d`, Monday start: the week belongs to the year of its Thursday. */
function weekId(d: Day): string {
  const thursday = addDays(d, 3 - ((weekday(d) + 6) % 7));
  const year = thursday.slice(0, 4);
  const week = Math.floor(daysBetween(`${year}-01-01`, thursday) / 7) + 1;
  return `week-${year}-W${String(week).padStart(2, "0")}`;
}

/** The stored record, or null when missing or invalid (treated as a first visit). */
function parseRecord(raw: string | null): CounterRecord | null {
  try {
    const r = JSON.parse(raw ?? "null");
    return isDay(r?.first) && typeof r.week === "string" && typeof r.returned === "boolean" ? r : null;
  } catch {
    return null;
  }
}

/**
 * Run once per page load at app start. On the hosted copy, with a site code set and the browser
 * not opted out, sends each count that is due through `send` and records it as sent. A `?nocount`
 * query (before the hash) opts the browser out for good, starting with this visit. Counts are only
 * sent after storage was read and the record saved, so missing or blocked storage sends nothing
 * rather than `new` on every load. Never throws: storage, URL and send failures are swallowed.
 */
export function countVisit(
  pageUrl: string,
  today: Day,
  storage: StorageLike | null,
  send: (name: string) => void,
  code: string = GOATCOUNTER_CODE,
): void {
  try {
    const url = new URL(pageUrl);
    // Raw calls, not readKey/writeKey: a throwing read must abort, not look like a first visit.
    if (!storage) return;
    if (url.searchParams.has("nocount")) storage.setItem(NOCOUNT_KEY, "1");
    if (!isHostedCopy(url) || code === "" || storage.getItem(NOCOUNT_KEY) !== null) return;

    const prev = parseRecord(storage.getItem(COUNTER_KEY));
    const week = weekId(today);
    const first = prev?.first ?? today;
    const names: string[] = [];
    if (!prev) names.push("new");
    if (prev?.week !== week) names.push(week);
    const returned = prev?.returned === true || daysBetween(first, today) >= 7;
    if (returned && !prev?.returned) names.push("return-7d");
    if (names.length === 0) return;

    storage.setItem(COUNTER_KEY, JSON.stringify({ first, week, returned }));
    for (const name of names) {
      try {
        send(name);
      } catch {
        // A blocked or failed count must never break the app.
      }
    }
  } catch {
    // Same: counting is best effort.
  }
}

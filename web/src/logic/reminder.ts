// Backup reminder (spec 6.7), kept from v1 `needsBackupReminder`.
import { daysBetween, type Day } from "./dates";
import { activeDays } from "./streak";
import type { StateV2 } from "./state";

/**
 * True 8+ days after the last export, or, never exported, 7+ days after the oldest dated thing
 * (a Step tick, a Lesson finish, a NeetCode solve or a Shaky review). False when there is nothing dated yet.
 * The caller hides it for the rest of the day after "Not today".
 */
export function needsBackupReminder(state: StateV2, today: Day): boolean {
  if (state.lastExport !== null) return daysBetween(state.lastExport, today) >= 8;
  const dated = [...activeDays(state), ...state.reviews.map((r) => r.date)].sort();
  return dated.length > 0 && daysBetween(dated[0], today) >= 7;
}

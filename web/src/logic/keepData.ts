// Signed-out progress can be cleared by the browser: what the app says about it, and asking the browser not to.
import type { Day } from "./dates";
import { readKey, writeKey, type StorageLike } from "./storage";
import { activeDays } from "./streak";
import type { StateV2 } from "./state";

/** After "Progress is saved in this browser only." on Today and "Your progress lives only in this browser." on Backup. */
export const CAN_BE_CLEARED = "A browser can clear it. Safari may do so after a week without a visit.";

/** The first day this browser opened the app, then `ASKED` once it was asked. Not part of the synced or exported state. */
export const KEEP_DATA_KEY = "interview-quest-v2-keep-data";
const ASKED = "asked";

/**
 * Ask the browser, once, to keep this site's data. Call on page load. Firefox may show a permission prompt, so it
 * never asks on the first day this browser opened the app, whatever progress Sync or an import brought, and only
 * once there is progress to keep. Nothing depends on the answer, and a browser that refuses or cannot do it changes
 * nothing. If the asking cannot be remembered, it does not ask.
 */
export async function askToKeepData(
  state: StateV2,
  today: Day,
  storage: StorageLike | null,
  manager: Partial<Pick<StorageManager, "persist">> | undefined,
): Promise<void> {
  if (!manager?.persist) return;
  const kept = readKey(storage, KEEP_DATA_KEY);
  if (kept === null) {
    writeKey(storage, KEEP_DATA_KEY, today);
    return;
  }
  if (kept === ASKED || kept >= today || activeDays(state).size === 0) return;
  if (!writeKey(storage, KEEP_DATA_KEY, ASKED)) return;
  try {
    await manager.persist();
  } catch {
    // Refused or blocked: the data stays as it was.
  }
}

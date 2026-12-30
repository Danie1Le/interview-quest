import { useReducer } from "react";
import { dayOf, type Day } from "../../logic/dates";
import { readKey, writeKey, type StorageLike } from "../../logic/storage";

// Fallback when storage is unavailable: the flag still holds until the page closes.
const memory = new Map<string, Day>();

/**
 * A per-day flag kept under `key` (value = the day it was set), such as "Not today" on the backup
 * reminder or "Skip today" on the Warm-up. True only on the day it was set.
 */
export function useDayFlag(storage: StorageLike | null, key: string, today: Day): [boolean, (on: boolean) => void] {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const on = readKey(storage, key) === today || memory.get(key) === today;
  const set = (value: boolean) => {
    if (value) {
      const day = dayOf(new Date());
      memory.set(key, day);
      writeKey(storage, key, day);
    } else {
      memory.delete(key);
      try {
        storage?.removeItem(key);
      } catch {
        // storage unavailable: memory already cleared
      }
    }
    rerender();
  };
  return [on, set];
}

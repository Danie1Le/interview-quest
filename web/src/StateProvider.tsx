// React wiring for the app state (spec 7.1): one store, saved on every change,
// updated when another tab writes `interview-quest-v2`.
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { Snapshot, Store } from "./logic/store";
import type { StorageLike } from "./logic/storage";

const StoreContext = createContext<Store | null>(null);

/** `window.localStorage`, or null when even reading the property throws (blocked site data). */
export function browserStorage(): StorageLike | null {
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function StateProvider({ store, children }: { store: Store; children: ReactNode }) {
  useEffect(() => store.listen(window), [store]);
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

/** The store, for actions: `update`, `applyImport`, `reset`, `exportNow`. */
export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside <StateProvider>");
  return store;
}

/** The current state, storage status and load warning; re-renders on every change. */
export function useAppState(): Snapshot {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

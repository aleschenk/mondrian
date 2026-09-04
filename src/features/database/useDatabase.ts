import { useEffect, useState, useSyncExternalStore } from "react";
import type * as Y from "yjs";
import type {
  DatabaseSnapshot,
  DatabaseStore,
} from "@/domain/ports/DatabaseStore";
import { createYjsDatabase } from "@/infrastructure/yjs/YjsDatabase";

type Entry = Readonly<{ ydoc: Y.Doc; store: DatabaseStore }>;

/**
 * Build a DatabaseStore over a page's Y.Doc and tear it down on unmount/page
 * change. Returns `null` until the store for the current `ydoc` is ready (so a
 * stale/destroyed store is never used, including under StrictMode).
 */
export const useDatabaseStore = (ydoc: Y.Doc): DatabaseStore | null => {
  const [entry, setEntry] = useState<Entry | null>(null);

  useEffect(() => {
    const store = createYjsDatabase(ydoc);
    let active = true;
    // Defer the state update out of the effect body (avoids cascading renders).
    void Promise.resolve().then(() => {
      if (active) setEntry({ ydoc, store });
    });
    return () => {
      active = false;
      store.destroy();
    };
  }, [ydoc]);

  return entry !== null && entry.ydoc === ydoc ? entry.store : null;
};

export const useDatabaseSnapshot = (store: DatabaseStore): DatabaseSnapshot =>
  useSyncExternalStore(store.subscribe, store.getSnapshot);

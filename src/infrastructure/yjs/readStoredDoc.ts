import * as Y from "yjs";

const UPDATES_STORE = "updates";

const readUpdates = (dbName: string): Promise<ReadonlyArray<Uint8Array>> =>
  new Promise((resolve, reject) => {
    const open = indexedDB.open(dbName);
    let missing = false;
    open.onupgradeneeded = () => {
      // Only fires if the database doesn't exist: abort so it isn't created.
      missing = true;
      open.transaction?.abort();
    };
    open.onerror = () => {
      if (missing) resolve([]);
      else reject(open.error ?? new Error(`could not open ${dbName}`));
    };
    open.onsuccess = () => {
      const db = open.result;
      // Never block the deletion of the page being read.
      db.onversionchange = () => db.close();
      const read = db
        .transaction(UPDATES_STORE)
        .objectStore(UPDATES_STORE)
        .getAll();
      read.onerror = () => {
        db.close();
        reject(read.error ?? new Error(`could not read ${dbName}`));
      };
      read.onsuccess = () => {
        db.close();
        resolve(read.result as Uint8Array[]);
      };
    };
  });

/**
 * A read-only copy of a document stored by y-indexeddb. Unlike opening an
 * `IndexeddbPersistence`, it writes nothing, so many pages can be read cheaply.
 */
export const readStoredDoc = async (dbName: string): Promise<Y.Doc> => {
  const updates = await readUpdates(dbName);
  const ydoc = new Y.Doc();
  ydoc.transact(() => {
    for (const update of updates) Y.applyUpdate(ydoc, update);
  });
  return ydoc;
};

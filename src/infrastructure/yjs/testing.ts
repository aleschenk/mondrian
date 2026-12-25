import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

/** Give the test an empty, isolated in-memory IndexedDB. */
export const resetIndexedDb = (): void => {
  globalThis.indexedDB = new IDBFactory();
};

/** How many incremental updates y-indexeddb holds for a database. */
export const countStoredUpdates = (dbName: string): Promise<number> =>
  new Promise((resolve, reject) => {
    const open = indexedDB.open(dbName);
    open.onerror = () => reject(open.error ?? new Error("open failed"));
    open.onsuccess = () => {
      const db = open.result;
      const count = db.transaction("updates").objectStore("updates").count();
      count.onerror = () => reject(count.error ?? new Error("count failed"));
      count.onsuccess = () => {
        db.close();
        resolve(count.result);
      };
    };
  });

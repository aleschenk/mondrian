import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";
import { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";
import { PageRecord } from "@/domain/page/PageRecord";
import { PageTitle } from "@/domain/page/PageTitle";
import {
  collectSubtreeIds,
  orderToAppend,
  orderedSiblings,
} from "@/domain/page/PageTree";
import type {
  CreatePageInput,
  MovePageInput,
  WorkspaceStore,
} from "@/domain/ports/WorkspaceStore";

const WORKSPACE_DB = "mondrian:workspace";
const PAGES_KEY = "pages";

/**
 * WorkspaceStore backed by a single Yjs document persisted in IndexedDB. The
 * cached `snapshot` keeps a stable array reference between changes, which lets
 * React bind to it with `useSyncExternalStore` without render loops.
 *
 * Each page is one plain record, so if two devices change the same page while
 * offline (say, title and position), only one of the changes is kept.
 */
export const createYjsWorkspaceStore = (
  doc: Y.Doc = new Y.Doc(),
): WorkspaceStore => {
  const pages = doc.getMap<PageRecord>(PAGES_KEY);
  const persistence = new IndexeddbPersistence(WORKSPACE_DB, doc);
  const listeners = new Set<() => void>();
  let snapshot: ReadonlyArray<PageMeta> = [];

  const recompute = (): void => {
    const metas: PageMeta[] = [];
    for (const record of pages.values()) {
      const meta = PageRecord.toMeta(record);
      if (meta !== null) metas.push(meta);
    }
    snapshot = metas;
  };

  const emit = (): void => {
    for (const listener of listeners) listener();
  };

  recompute();
  pages.observe(() => {
    recompute();
    emit();
  });

  const ready = persistence.whenSynced.then(() => {
    recompute();
    emit();
  });

  return {
    ready,
    list: () => snapshot,
    get: (id) => snapshot.find((page) => page.id === id),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    create: (input: CreatePageInput) => {
      const meta: PageMeta = {
        id: PageId.generate(),
        title: input.title ?? PageTitle.empty(),
        parentId: input.parentId,
        order: orderToAppend(orderedSiblings(snapshot, input.parentId)),
        icon: null,
        kind: input.kind ?? "document",
      };
      pages.set(meta.id, PageRecord.fromMeta(meta));
      return meta;
    },
    rename: (id, title) => {
      const record = pages.get(id);
      if (record === undefined) return;
      pages.set(id, { ...record, title });
    },
    setIcon: (id, icon) => {
      const record = pages.get(id);
      if (record === undefined) return;
      pages.set(id, { ...record, icon });
    },
    move: (input: MovePageInput) => {
      const record = pages.get(input.id);
      if (record === undefined) return;
      pages.set(input.id, {
        ...record,
        parentId: input.parentId,
        order: input.order,
      });
    },
    remove: (id) => {
      const ids = collectSubtreeIds(snapshot, id);
      doc.transact(() => {
        for (const pageId of ids) pages.delete(pageId);
      });
    },
    restore: (metas) => {
      const missing = metas.filter((meta) => !pages.has(meta.id));
      doc.transact(() => {
        for (const meta of missing) pages.set(meta.id, PageRecord.fromMeta(meta));
      });
      return missing.length;
    },
    destroy: () => {
      listeners.clear();
      void persistence.destroy();
      doc.destroy();
    },
  };
};

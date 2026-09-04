import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";
import { FractionalOrder } from "@/domain/page/FractionalOrder";
import { IconEmoji } from "@/domain/page/IconEmoji";
import { PageId } from "@/domain/page/PageId";
import type { PageKind } from "@/domain/page/PageKind";
import type { PageMeta } from "@/domain/page/PageMeta";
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
 * Persisted shape of a page (plain JSON in Yjs). Kept whole per page for
 * simplicity; a future refinement could store each page as a nested Y.Map for
 * field-level conflict resolution under real-time collaboration.
 */
type PageRecord = Readonly<{
  id: string;
  title: string;
  parentId: string | null;
  order: string;
  icon: string | null;
  kind: string;
}>;

const toRecord = (meta: PageMeta): PageRecord => ({
  id: meta.id,
  title: meta.title,
  parentId: meta.parentId,
  order: meta.order,
  icon: meta.icon,
  kind: meta.kind,
});

/** Map a persisted record back to a domain value, dropping invalid records. */
const toMeta = (record: PageRecord): PageMeta | null => {
  const id = PageId.fromString(record.id);
  if (!id.ok) return null;
  let parentId: PageId | null = null;
  if (record.parentId !== null) {
    const parent = PageId.fromString(record.parentId);
    if (!parent.ok) return null;
    parentId = parent.value;
  }
  const rawIcon = record.icon ?? null;
  let icon: IconEmoji | null = null;
  if (rawIcon !== null) {
    const parsed = IconEmoji.fromString(rawIcon);
    if (parsed.ok) icon = parsed.value;
  }
  const kind: PageKind =
    record.kind === "database" ? "database" : "document";
  return {
    id: id.value,
    title: PageTitle.of(record.title),
    parentId,
    order: FractionalOrder.fromString(record.order),
    icon,
    kind,
  };
};

/**
 * WorkspaceStore backed by a single Yjs document persisted in IndexedDB. The
 * cached `snapshot` keeps a stable array reference between changes, which lets
 * React bind to it with `useSyncExternalStore` without render loops.
 */
export const createYjsWorkspaceStore = (): WorkspaceStore => {
  const doc = new Y.Doc();
  const pages = doc.getMap<PageRecord>(PAGES_KEY);
  const persistence = new IndexeddbPersistence(WORKSPACE_DB, doc);
  const listeners = new Set<() => void>();
  let snapshot: ReadonlyArray<PageMeta> = [];

  const recompute = (): void => {
    const metas: PageMeta[] = [];
    for (const record of pages.values()) {
      const meta = toMeta(record);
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
      pages.set(meta.id, toRecord(meta));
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
    destroy: () => {
      listeners.clear();
      void persistence.destroy();
      doc.destroy();
    },
  };
};

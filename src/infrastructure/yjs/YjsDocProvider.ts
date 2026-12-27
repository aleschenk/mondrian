import { nanoid } from "nanoid";
import * as Y from "yjs";
import { IndexeddbPersistence, clearDocument } from "y-indexeddb";
import { Awareness } from "y-protocols/awareness";
import type { SyncConnection } from "@/infrastructure/sync/SyncConnection";
import { docText } from "@/infrastructure/yjs/docText";
import { readStoredDoc } from "@/infrastructure/yjs/readStoredDoc";
import { seedDatabase } from "@/infrastructure/yjs/YjsDatabase";
import type { PageId } from "@/domain/page/PageId";
import type { PageKind } from "@/domain/page/PageKind";
import type { DocProvider, DocSession } from "@/domain/ports/DocProvider";

/** XML fragment name BlockNote binds to within each page's Y.Doc. */
const FRAGMENT_NAME = "document-store";

const dbName = (pageId: PageId): string => `mondrian:page:${pageId}`;
/** Name of the page's document on the server (see `server/docNames.ts`). */
const syncName = (pageId: PageId): string => `page:${pageId}`;

const isEmpty = (ydoc: Y.Doc): boolean => ydoc.store.clients.size === 0;

/**
 * The first content of a page. It is written once, by whoever creates the page:
 * if each device let the editor fill in an empty page on its own, merging them
 * would leave two root blocks, which the editor can't represent.
 */
const initialContent = (kind: PageKind): Uint8Array => {
  const ydoc = new Y.Doc();
  if (kind === "database") {
    seedDatabase(ydoc);
  } else {
    const group = new Y.XmlElement("blockGroup");
    const block = new Y.XmlElement("blockContainer");
    block.setAttribute("id", nanoid());
    block.insert(0, [new Y.XmlElement("paragraph")]);
    group.insert(0, [block]);
    ydoc.getXmlFragment(FRAGMENT_NAME).insert(0, [group]);
  }
  const update = Y.encodeStateAsUpdate(ydoc);
  ydoc.destroy();
  return update;
};

const assertReadable = (content: Uint8Array): void => {
  const ydoc = new Y.Doc();
  try {
    Y.applyUpdate(ydoc, content);
    if (ydoc.store.pendingStructs !== null) throw new Error("incomplete");
  } finally {
    ydoc.destroy();
  }
};

export interface YjsDocProvider extends DocProvider {
  /** Exchange a page with the server without opening it. */
  syncPage(pageId: PageId): Promise<void>;
}

/**
 * Each page is a Y.Doc persisted to its own IndexedDB database and, if there is
 * a `connection`, synced with the server while it's open. The browser's copy is
 * always written first, so everything works offline.
 */
export const createYjsDocProvider = (
  connection?: SyncConnection,
): YjsDocProvider => {
  /** Content of pages created here that may not have reached IndexedDB yet. */
  const created = new Map<PageId, Uint8Array>();
  const openDocs = new Map<PageId, Set<Y.Doc>>();

  const load = (pageId: PageId) => {
    const ydoc = new Y.Doc();
    const persistence = new IndexeddbPersistence(dbName(pageId), ydoc);
    const content = created.get(pageId);
    if (content !== undefined) Y.applyUpdate(ydoc, content);
    return { ydoc, persistence };
  };

  /** Load a page, use it and close it, waiting until it's stored. */
  const withStoredDoc = async (
    pageId: PageId,
    action: (ydoc: Y.Doc) => Promise<void> | void,
  ): Promise<void> => {
    const { ydoc, persistence } = load(pageId);
    try {
      await persistence.whenSynced;
      await action(ydoc);
    } finally {
      await persistence.destroy();
      ydoc.destroy();
    }
  };

  const syncPage = async (pageId: PageId): Promise<void> => {
    if (connection === undefined) return;
    await withStoredDoc(pageId, async (ydoc) => {
      const synced = connection.sync(syncName(pageId), ydoc, null);
      let stopWaiting = (): void => undefined;
      const disconnected = new Promise<never>((_, reject) => {
        const fail = (): void => reject(new Error(`could not sync ${pageId}`));
        const timeout = setTimeout(fail, 20_000);
        const unsubscribe = connection.onChange(fail);
        stopWaiting = () => {
          clearTimeout(timeout);
          unsubscribe();
        };
      });
      try {
        await Promise.race([synced.whenExchanged, disconnected]);
      } finally {
        stopWaiting();
        synced.destroy();
      }
    });
  };

  return {
    create: (pageId, kind) => {
      created.set(pageId, initialContent(kind));
      // Loading it is enough to store it.
      void withStoredDoc(pageId, () => undefined).then(() =>
        created.delete(pageId),
      );
    },

    open: (pageId: PageId): DocSession => {
      const { ydoc, persistence } = load(pageId);
      const awareness = new Awareness(ydoc);
      const synced = connection?.sync(syncName(pageId), ydoc, awareness);
      const docs = openDocs.get(pageId) ?? new Set();
      openDocs.set(pageId, docs.add(ydoc));
      return {
        ydoc,
        fragment: ydoc.getXmlFragment(FRAGMENT_NAME),
        provider: { awareness },
        whenSynced: persistence.whenSynced.then(() =>
          // Nothing here: another device created it. Editing it before it
          // downloads would conflict with what it already has.
          isEmpty(ydoc) ? synced?.whenDownloaded : undefined,
        ),
        destroy: () => {
          docs.delete(ydoc);
          if (docs.size === 0) openDocs.delete(pageId);
          synced?.destroy();
          awareness.destroy();
          void persistence.destroy();
          ydoc.destroy();
        },
      };
    },

    readText: async (pageId) => {
      const ydoc = await readStoredDoc(dbName(pageId));
      const text = docText(ydoc, ydoc.getXmlFragment(FRAGMENT_NAME));
      ydoc.destroy();
      return text;
    },

    exportContent: async (pageId) => {
      const ydoc = await readStoredDoc(dbName(pageId));
      const content = Y.encodeStateAsUpdate(ydoc);
      ydoc.destroy();
      return content;
    },

    importContents: async (contents) => {
      contents.forEach(assertReadable);
      for (const [pageId, content] of contents) {
        await withStoredDoc(pageId, (ydoc) => Y.applyUpdate(ydoc, content));
        for (const ydoc of openDocs.get(pageId) ?? []) {
          Y.applyUpdate(ydoc, content);
        }
        // Best effort: whatever isn't uploaded now is on the next connection.
        if (connection?.isConnected()) {
          await syncPage(pageId).catch(() => undefined);
        }
      }
    },

    syncPage,

    delete: async (pageId) => {
      created.delete(pageId);
      await clearDocument(dbName(pageId));
    },
  };
};

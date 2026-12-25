import * as Y from "yjs";
import { IndexeddbPersistence, clearDocument } from "y-indexeddb";
import { Awareness } from "y-protocols/awareness";
import { docText } from "@/infrastructure/yjs/docText";
import { readStoredDoc } from "@/infrastructure/yjs/readStoredDoc";
import type { PageId } from "@/domain/page/PageId";
import type { DocProvider, DocSession } from "@/domain/ports/DocProvider";

/** XML fragment name BlockNote binds to within each page's Y.Doc. */
const FRAGMENT_NAME = "document-store";

const dbName = (pageId: PageId): string => `mondrian:page:${pageId}`;

/**
 * Local, single-user document provider: each page is a Y.Doc persisted to its
 * own IndexedDB database. No network/awareness provider yet — adding a
 * y-websocket provider here (whose `awareness` populates `DocSession.provider`)
 * is all that's needed to turn this into real-time collaboration.
 */
export const createYjsDocProvider = (): DocProvider => ({
  open: (pageId: PageId): DocSession => {
    const ydoc = new Y.Doc();
    const persistence = new IndexeddbPersistence(dbName(pageId), ydoc);
    // Local-only awareness: inert without a network provider, but it keeps the
    // editor's collaboration plugin fully wired. Swapping this for a
    // y-websocket provider's awareness is what enables live cursors later.
    const awareness = new Awareness(ydoc);
    return {
      ydoc,
      fragment: ydoc.getXmlFragment(FRAGMENT_NAME),
      provider: { awareness },
      whenSynced: persistence.whenSynced.then(() => undefined),
      destroy: () => {
        awareness.destroy();
        void persistence.destroy();
        ydoc.destroy();
      },
    };
  },
  readText: async (pageId: PageId): Promise<string> => {
    const ydoc = await readStoredDoc(dbName(pageId));
    const text = docText(ydoc, ydoc.getXmlFragment(FRAGMENT_NAME));
    ydoc.destroy();
    return text;
  },
  delete: async (pageId: PageId): Promise<void> => {
    await clearDocument(dbName(pageId));
  },
});

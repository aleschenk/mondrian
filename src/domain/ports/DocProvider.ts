import type * as Y from "yjs";
import type { Awareness } from "y-protocols/awareness";
import type { PageId } from "@/domain/page/PageId";

/**
 * Collaboration provider as consumed by the editor. The local single-user
 * implementation has no provider; the future real-time implementation supplies
 * a y-websocket provider whose `awareness` drives remote cursors.
 */
export type CollaborationProvider = Readonly<{ awareness?: Awareness }>;

/**
 * A live handle on a single page's content document. `fragment` is bound
 * directly to the BlockNote editor; `whenSynced` resolves once local
 * persistence has hydrated the document.
 */
export interface DocSession {
  readonly ydoc: Y.Doc;
  readonly fragment: Y.XmlFragment;
  readonly provider?: CollaborationProvider;
  readonly whenSynced: Promise<void>;
  destroy(): void;
}

/**
 * Port that yields a page's content document. Abstracts *where* the document is
 * persisted/synced (IndexedDB today, y-websocket + Go later) while keeping the
 * document model (Yjs) constant.
 */
export interface DocProvider {
  open(pageId: PageId): DocSession;
  /** The page's stored content as plain text, for searching. */
  readText(pageId: PageId): Promise<string>;
  /** Permanently discard a page's persisted content document. */
  delete(pageId: PageId): Promise<void>;
}

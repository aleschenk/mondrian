import type * as Y from "yjs";
import type { Awareness } from "y-protocols/awareness";
import type { PageId } from "@/domain/page/PageId";
import type { PageKind } from "@/domain/page/PageKind";

/**
 * Collaboration provider as consumed by the editor. Its `awareness` carries the
 * cursors of the other devices that have the page open.
 */
export type CollaborationProvider = Readonly<{ awareness?: Awareness }>;

/**
 * A live handle on a single page's content document. `fragment` is bound
 * directly to the BlockNote editor; `whenSynced` resolves once the document can
 * be edited: loaded from this browser or, if it isn't here yet, downloaded.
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
 * persisted/synced while keeping the document model (Yjs) constant.
 */
export interface DocProvider {
  /** Write the initial content of a page that was just created. */
  create(pageId: PageId, kind: PageKind): void;
  open(pageId: PageId): DocSession;
  /** The page's stored content as plain text, for searching. */
  readText(pageId: PageId): Promise<string>;
  /** The page's stored content, encoded for a backup. */
  exportContent(pageId: PageId): Promise<Uint8Array>;
  /**
   * Merge content from a backup into the stored pages. Rejects without writing
   * anything if some of it is unreadable.
   */
  importContents(contents: ReadonlyMap<PageId, Uint8Array>): Promise<void>;
  /** Discard this browser's copy of a page's content. */
  delete(pageId: PageId): Promise<void>;
}

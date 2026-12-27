import type { FractionalOrder } from "@/domain/page/FractionalOrder";
import type { IconEmoji } from "@/domain/page/IconEmoji";
import type { PageId } from "@/domain/page/PageId";
import type { PageKind } from "@/domain/page/PageKind";
import type { PageMeta } from "@/domain/page/PageMeta";
import type { PageTitle } from "@/domain/page/PageTitle";

export type CreatePageInput = Readonly<{
  parentId: PageId | null;
  title?: PageTitle;
  kind?: PageKind;
}>;

export type MovePageInput = Readonly<{
  id: PageId;
  parentId: PageId | null;
  order: FractionalOrder;
}>;

/**
 * Port for reading and mutating the workspace's page tree. Backed by a Yjs
 * document kept in IndexedDB, and synced with the server when there is one.
 */
export interface WorkspaceStore {
  /** Resolves once the initial persisted state has loaded. */
  readonly ready: Promise<void>;
  /** Snapshot of every page (flat, unordered). Derive the tree with `buildForest`. */
  list(): ReadonlyArray<PageMeta>;
  get(id: PageId): PageMeta | undefined;
  /** Observe changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Create a page, appended after its siblings. Returns the created metadata. */
  create(input: CreatePageInput): PageMeta;
  rename(id: PageId, title: PageTitle): void;
  setIcon(id: PageId, icon: IconEmoji | null): void;
  /** Reparent and/or reorder a page. */
  move(input: MovePageInput): void;
  /** Delete a page and all of its descendants. */
  remove(id: PageId): void;
  /** Add pages from a backup, keeping those that already exist as they are.
   * Returns how many were added. */
  restore(pages: ReadonlyArray<PageMeta>): number;
  destroy(): void;
}

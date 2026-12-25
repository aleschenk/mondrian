import { FractionalOrder } from "@/domain/page/FractionalOrder";
import type { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";

/** A node in the rendered page hierarchy. */
export type PageNode = Readonly<{
  meta: PageMeta;
  children: ReadonlyArray<PageNode>;
}>;

/** Ties (pages created concurrently) break by id, so the order is always stable. */
const compareOrder = (a: PageMeta, b: PageMeta): number => {
  if (a.order !== b.order) return a.order < b.order ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

/**
 * The parent each page is actually shown under. Merging concurrent edits can
 * leave a page whose parent is missing, or pages that are each other's
 * ancestors; no page may be dropped, so orphans surface at the root, and so
 * does one page per cycle (the smallest id, so every client agrees).
 */
const effectiveParents = (
  pages: ReadonlyArray<PageMeta>,
): ReadonlyMap<PageId, PageId | null> => {
  const existing = new Set(pages.map((page) => page.id));
  const parents = new Map<PageId, PageId | null>();
  for (const { id, parentId } of pages) {
    parents.set(id, parentId !== null && existing.has(parentId) ? parentId : null);
  }
  const settled = new Set<PageId>();
  for (const page of pages) {
    const path: PageId[] = [];
    let current: PageId | null = page.id;
    while (current !== null && !settled.has(current)) {
      const start = path.indexOf(current);
      if (start !== -1) {
        const root = path.slice(start).reduce((a, b) => (a < b ? a : b));
        parents.set(root, null);
        break;
      }
      path.push(current);
      current = parents.get(current) ?? null;
    }
    for (const id of path) settled.add(id);
  }
  return parents;
};

const childrenByParent = (
  pages: ReadonlyArray<PageMeta>,
): ReadonlyMap<PageId | null, ReadonlyArray<PageMeta>> => {
  const parents = effectiveParents(pages);
  const byParent = new Map<PageId | null, PageMeta[]>();
  for (const page of pages) {
    const key = parents.get(page.id) ?? null;
    const siblings = byParent.get(key) ?? [];
    siblings.push(page);
    byParent.set(key, siblings);
  }
  for (const siblings of byParent.values()) siblings.sort(compareOrder);
  return byParent;
};

/** Build the page forest from a flat list, siblings sorted by fractional order. */
export const buildForest = (
  pages: ReadonlyArray<PageMeta>,
): ReadonlyArray<PageNode> => {
  const byParent = childrenByParent(pages);
  const nodesUnder = (parentId: PageId | null): ReadonlyArray<PageNode> =>
    (byParent.get(parentId) ?? []).map((meta) => ({
      meta,
      children: nodesUnder(meta.id),
    }));
  return nodesUnder(null);
};

/** Pages shown directly under `parentId`, in order. */
export const orderedSiblings = (
  pages: ReadonlyArray<PageMeta>,
  parentId: PageId | null,
): ReadonlyArray<PageMeta> => childrenByParent(pages).get(parentId) ?? [];

/**
 * Fractional order right after `before`, given the orders that follow it. No
 * key fits between equal ones, so tied siblings are skipped as a group.
 */
export const orderAfter = (
  before: FractionalOrder | null,
  following: ReadonlyArray<FractionalOrder>,
): FractionalOrder =>
  FractionalOrder.between(
    before,
    following.find((order) => before === null || order > before) ?? null,
  );

/** Fractional order to place a page at `index` among `siblings` (already ordered). */
export const orderToInsertAt = (
  siblings: ReadonlyArray<PageMeta>,
  index: number,
): FractionalOrder => {
  const clamped = Math.max(0, Math.min(index, siblings.length));
  return orderAfter(
    clamped > 0 ? siblings[clamped - 1].order : null,
    siblings.slice(clamped).map((page) => page.order),
  );
};

/** Fractional order to append after the last sibling. */
export const orderToAppend = (
  siblings: ReadonlyArray<PageMeta>,
): FractionalOrder =>
  FractionalOrder.between(
    siblings.length > 0 ? siblings[siblings.length - 1].order : null,
    null,
  );

/** A page together with all of its descendants — used for cascade deletion. */
export const collectSubtreeIds = (
  pages: ReadonlyArray<PageMeta>,
  rootId: PageId,
): ReadonlyArray<PageId> => {
  const byParent = childrenByParent(pages);
  const collected: PageId[] = [];
  const visit = (id: PageId): void => {
    collected.push(id);
    for (const child of byParent.get(id) ?? []) visit(child.id);
  };
  visit(rootId);
  return collected;
};

export const findMeta = (
  pages: ReadonlyArray<PageMeta>,
  id: PageId,
): PageMeta | undefined => pages.find((page) => page.id === id);

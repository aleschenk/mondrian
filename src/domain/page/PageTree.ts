import { FractionalOrder } from "@/domain/page/FractionalOrder";
import type { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";

/** A node in the rendered page hierarchy. */
export type PageNode = Readonly<{
  meta: PageMeta;
  children: ReadonlyArray<PageNode>;
}>;

const compareOrder = (a: PageMeta, b: PageMeta): number =>
  a.order < b.order ? -1 : a.order > b.order ? 1 : 0;

/** Pages whose declared parent is missing surface at the root, never dropped. */
const effectiveParentId = (
  page: PageMeta,
  existing: ReadonlySet<PageId>,
): PageId | null =>
  page.parentId !== null && existing.has(page.parentId) ? page.parentId : null;

/** Build the page forest from a flat list, siblings sorted by fractional order. */
export const buildForest = (
  pages: ReadonlyArray<PageMeta>,
): ReadonlyArray<PageNode> => {
  const existing = new Set(pages.map((page) => page.id));
  const byParent = new Map<PageId | null, PageMeta[]>();
  for (const page of pages) {
    const key = effectiveParentId(page, existing);
    const siblings = byParent.get(key) ?? [];
    siblings.push(page);
    byParent.set(key, siblings);
  }
  const nodesUnder = (parentId: PageId | null): ReadonlyArray<PageNode> =>
    [...(byParent.get(parentId) ?? [])]
      .sort(compareOrder)
      .map((meta) => ({ meta, children: nodesUnder(meta.id) }));
  return nodesUnder(null);
};

/** Direct children of `parentId`, in order. */
export const orderedSiblings = (
  pages: ReadonlyArray<PageMeta>,
  parentId: PageId | null,
): ReadonlyArray<PageMeta> =>
  pages.filter((page) => page.parentId === parentId).sort(compareOrder);

/** Fractional order to place a page at `index` among `siblings` (already ordered). */
export const orderToInsertAt = (
  siblings: ReadonlyArray<PageMeta>,
  index: number,
): FractionalOrder => {
  const clamped = Math.max(0, Math.min(index, siblings.length));
  const before = clamped > 0 ? siblings[clamped - 1].order : null;
  const after = clamped < siblings.length ? siblings[clamped].order : null;
  return FractionalOrder.between(before, after);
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
  const childrenByParent = new Map<PageId, PageMeta[]>();
  for (const page of pages) {
    if (page.parentId === null) continue;
    const arr = childrenByParent.get(page.parentId) ?? [];
    arr.push(page);
    childrenByParent.set(page.parentId, arr);
  }
  const collected: PageId[] = [];
  const visit = (id: PageId): void => {
    collected.push(id);
    for (const child of childrenByParent.get(id) ?? []) visit(child.id);
  };
  visit(rootId);
  return collected;
};

export const findMeta = (
  pages: ReadonlyArray<PageMeta>,
  id: PageId,
): PageMeta | undefined => pages.find((page) => page.id === id);

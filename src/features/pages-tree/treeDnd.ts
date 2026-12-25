import type { FractionalOrder } from "@/domain/page/FractionalOrder";
import type { PageId } from "@/domain/page/PageId";
import { orderAfter, type PageNode } from "@/domain/page/PageTree";

/** A single row of the sidebar tree, flattened for drag & drop. */
export type FlatPage = Readonly<{
  id: PageId;
  parentId: PageId | null;
  order: FractionalOrder;
  depth: number;
  hasChildren: boolean;
  collapsed: boolean;
}>;

/** Depth-first flatten of the visible forest (children of collapsed nodes skipped). */
export const flattenForest = (
  forest: ReadonlyArray<PageNode>,
  collapsedIds: ReadonlySet<string>,
): ReadonlyArray<FlatPage> => {
  const flat: FlatPage[] = [];
  const walk = (
    nodes: ReadonlyArray<PageNode>,
    depth: number,
    parentId: PageId | null,
  ): void => {
    for (const node of nodes) {
      const hasChildren = node.children.length > 0;
      const collapsed = collapsedIds.has(node.meta.id);
      flat.push({
        id: node.meta.id,
        parentId,
        order: node.meta.order,
        depth,
        hasChildren,
        collapsed,
      });
      if (hasChildren && !collapsed) {
        walk(node.children, depth + 1, node.meta.id);
      }
    }
  };
  walk(forest, 0, null);
  return flat;
};

const arrayMove = <T>(
  items: ReadonlyArray<T>,
  from: number,
  to: number,
): T[] => {
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};

export type DropTarget = Readonly<{
  parentId: PageId | null;
  depth: number;
  order: FractionalOrder;
}>;

const parentForDepth = (
  depth: number,
  previous: FlatPage | undefined,
  ordered: ReadonlyArray<FlatPage>,
  overIndex: number,
): PageId | null => {
  if (depth === 0 || previous === undefined) return null;
  if (depth === previous.depth) return previous.parentId;
  if (depth > previous.depth) return previous.id;
  const ancestor = [...ordered.slice(0, overIndex)]
    .reverse()
    .find((item) => item.depth === depth);
  return ancestor ? ancestor.parentId : null;
};

/**
 * Where the dragged page would land: its new parent, indentation depth, and
 * fractional order. The caller passes the *visible* flat list with the active
 * page's subtree collapsed (so a page can't be dropped inside itself). Pure —
 * covered by treeDnd.test.ts.
 */
export const getDropTarget = (
  items: ReadonlyArray<FlatPage>,
  activeId: PageId,
  overId: PageId,
  dragOffsetX: number,
  indentationWidth: number,
): DropTarget | null => {
  const activeIndex = items.findIndex((item) => item.id === activeId);
  const overIndex = items.findIndex((item) => item.id === overId);
  if (activeIndex === -1 || overIndex === -1) return null;

  const active = items[activeIndex];
  const ordered = arrayMove(items, activeIndex, overIndex);
  const previous = ordered[overIndex - 1];
  const next = ordered[overIndex + 1];

  const projectedDepth =
    active.depth + Math.round(dragOffsetX / indentationWidth);
  const maxDepth = previous ? previous.depth + 1 : 0;
  const minDepth = next ? next.depth : 0;
  const depth = Math.max(minDepth, Math.min(projectedDepth, maxDepth));
  const parentId = parentForDepth(depth, previous, ordered, overIndex);

  const before = [...ordered.slice(0, overIndex)]
    .reverse()
    .find((item) => item.id !== activeId && item.parentId === parentId);
  const following = ordered
    .slice(overIndex + 1)
    .filter((item) => item.id !== activeId && item.parentId === parentId)
    .map((item) => item.order);
  const order = orderAfter(before?.order ?? null, following);

  return { parentId, depth, order };
};

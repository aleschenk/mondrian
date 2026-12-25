import { describe, expect, it } from "vitest";
import { FractionalOrder } from "@/domain/page/FractionalOrder";
import { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";
import { PageTitle } from "@/domain/page/PageTitle";
import { buildForest } from "@/domain/page/PageTree";
import { flattenForest, getDropTarget } from "@/features/pages-tree/treeDnd";

const id = (raw: string): PageId => {
  const result = PageId.fromString(raw);
  if (!result.ok) throw new Error(`invalid id in test: ${raw}`);
  return result.value;
};

const page = (
  raw: string,
  parentId: string | null,
  order: string,
): PageMeta => ({
  id: id(raw),
  title: PageTitle.of(raw),
  parentId: parentId === null ? null : id(parentId),
  order: FractionalOrder.fromString(order),
  icon: null,
  kind: "document",
});

// a (a0), b (a1) > b1 (a0), c (a2)
const forest = buildForest([
  page("a", null, "a0"),
  page("b", null, "a1"),
  page("b1", "b", "a0"),
  page("c", null, "a2"),
]);
const INDENT = 16;

describe("flattenForest", () => {
  it("flattens depth-first with depth and parent", () => {
    const flat = flattenForest(forest, new Set());
    expect(flat.map((f) => f.id)).toEqual([id("a"), id("b"), id("b1"), id("c")]);
    const b1 = flat.find((f) => f.id === id("b1"));
    expect(b1?.depth).toBe(1);
    expect(b1?.parentId).toBe(id("b"));
  });

  it("hides children of collapsed nodes", () => {
    const flat = flattenForest(forest, new Set([id("b")]));
    expect(flat.map((f) => f.id)).toEqual([id("a"), id("b"), id("c")]);
  });
});

describe("getDropTarget", () => {
  const flat = flattenForest(forest, new Set());
  const orderOf = (raw: string): FractionalOrder =>
    flat.find((f) => f.id === id(raw))!.order;

  it("reorders within the root (drop c at the top)", () => {
    const target = getDropTarget(flat, id("c"), id("a"), 0, INDENT);
    expect(target?.parentId).toBeNull();
    expect(target!.order < orderOf("a")).toBe(true);
  });

  it("reorders between siblings (drop c between a and b)", () => {
    const target = getDropTarget(flat, id("c"), id("b"), 0, INDENT);
    expect(target?.parentId).toBeNull();
    expect(orderOf("a") < target!.order).toBe(true);
    expect(target!.order < orderOf("b")).toBe(true);
  });

  it("reparents under the page above when dragged right", () => {
    const target = getDropTarget(flat, id("c"), id("b"), INDENT + 4, INDENT);
    expect(target?.parentId).toBe(id("a"));
    expect(target?.depth).toBe(1);
  });

  it("drops next to siblings that share the same order", () => {
    const tied = flattenForest(
      buildForest([
        page("a", null, "a0"),
        page("b", null, "a0"),
        page("c", null, "a1"),
      ]),
      new Set(),
    );
    const target = getDropTarget(tied, id("c"), id("b"), 0, INDENT);
    expect(target?.parentId).toBeNull();
    expect(target!.order > FractionalOrder.fromString("a0")).toBe(true);
  });

  it("returns null when the over id is unknown", () => {
    expect(getDropTarget(flat, id("c"), id("ghost"), 0, INDENT)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { FractionalOrder } from "@/domain/page/FractionalOrder";
import { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";
import { PageTitle } from "@/domain/page/PageTitle";
import {
  buildForest,
  collectSubtreeIds,
  orderToAppend,
  orderToInsertAt,
  orderedSiblings,
} from "@/domain/page/PageTree";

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

describe("buildForest", () => {
  it("nests children under their parent", () => {
    const forest = buildForest([
      page("root", null, "a0"),
      page("child", "root", "a0"),
    ]);
    expect(forest).toHaveLength(1);
    expect(forest[0].meta.id).toBe(id("root"));
    expect(forest[0].children).toHaveLength(1);
    expect(forest[0].children[0].meta.id).toBe(id("child"));
  });

  it("sorts siblings by fractional order regardless of input order", () => {
    const forest = buildForest([
      page("c", null, "a2"),
      page("a", null, "a0"),
      page("b", null, "a1"),
    ]);
    expect(forest.map((node) => node.meta.id)).toEqual([
      id("a"),
      id("b"),
      id("c"),
    ]);
  });

  it("surfaces orphaned pages (missing parent) at the root", () => {
    const forest = buildForest([page("orphan", "ghost", "a0")]);
    expect(forest).toHaveLength(1);
    expect(forest[0].meta.id).toBe(id("orphan"));
  });
});

describe("pages that are each other's ancestors", () => {
  const pages = [
    page("b", "a", "a0"),
    page("a", "b", "a0"),
    page("child", "b", "a0"),
    page("other", null, "a1"),
  ];

  it("keeps every page visible, regardless of input order", () => {
    for (const input of [pages, [...pages].reverse()]) {
      const forest = buildForest(input);
      expect(forest.map((node) => node.meta.id)).toEqual([id("a"), id("other")]);
      expect(forest[0].children[0].meta.id).toBe(id("b"));
      expect(forest[0].children[0].children[0].meta.id).toBe(id("child"));
    }
  });

  it("surfaces a page that is its own parent", () => {
    expect(buildForest([page("a", "a", "a0")])).toHaveLength(1);
  });

  it("deletes only what is shown under the page", () => {
    expect(collectSubtreeIds(pages, id("b"))).toEqual([id("b"), id("child")]);
    expect(collectSubtreeIds(pages, id("a"))).toEqual([
      id("a"),
      id("b"),
      id("child"),
    ]);
  });
});

describe("collectSubtreeIds", () => {
  it("returns the page and all of its descendants", () => {
    const pages = [
      page("root", null, "a0"),
      page("a", "root", "a0"),
      page("b", "root", "a1"),
      page("a1", "a", "a0"),
      page("other", null, "a1"),
    ];
    const ids = collectSubtreeIds(pages, id("root"));
    expect(new Set(ids)).toEqual(new Set([id("root"), id("a"), id("b"), id("a1")]));
    expect(ids).not.toContain(id("other"));
  });
});

describe("ordering helpers", () => {
  it("orderToAppend yields a key after the last sibling", () => {
    const siblings = [page("a", null, "a0"), page("b", null, "a1")];
    const next = orderToAppend(siblings);
    expect(siblings[1].order < next).toBe(true);
  });

  it("orderToInsertAt yields a key between the neighbours", () => {
    const siblings = [page("a", null, "a0"), page("b", null, "a1")];
    const between = orderToInsertAt(siblings, 1);
    expect(siblings[0].order < between).toBe(true);
    expect(between < siblings[1].order).toBe(true);
  });

  it("orderToInsertAt at index 0 yields a key before the first sibling", () => {
    const siblings = [page("a", null, "a0"), page("b", null, "a1")];
    const before = orderToInsertAt(siblings, 0);
    expect(before < siblings[0].order).toBe(true);
  });

  it("orders tied siblings by id and inserts after all of them", () => {
    const siblings = orderedSiblings(
      [page("c", null, "a1"), page("b", null, "a0"), page("a", null, "a0")],
      null,
    );
    expect(siblings.map((p) => p.id)).toEqual([id("a"), id("b"), id("c")]);
    const order = orderToInsertAt(siblings, 1);
    expect(order > siblings[1].order).toBe(true);
    expect(order < siblings[2].order).toBe(true);
  });
});

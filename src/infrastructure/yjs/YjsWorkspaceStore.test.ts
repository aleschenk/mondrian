// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";
import { IconEmoji } from "@/domain/page/IconEmoji";
import { PageTitle } from "@/domain/page/PageTitle";
import {
  buildForest,
  orderToInsertAt,
  orderedSiblings,
} from "@/domain/page/PageTree";
import type { WorkspaceStore } from "@/domain/ports/WorkspaceStore";
import { countStoredUpdates, resetIndexedDb } from "./testing";
import { createYjsWorkspaceStore } from "./YjsWorkspaceStore";

const WORKSPACE_DB = "mondrian:workspace";

const opened: WorkspaceStore[] = [];

const openStore = async (): Promise<WorkspaceStore> => {
  const store = createYjsWorkspaceStore();
  opened.push(store);
  await store.ready;
  return store;
};

/** Close the store and open a new one over the same database, like a page reload. */
const reload = (store: WorkspaceStore): Promise<WorkspaceStore> => {
  store.destroy();
  return openStore();
};

const icon = (raw: string): IconEmoji => {
  const result = IconEmoji.fromString(raw);
  if (!result.ok) throw new Error(`invalid icon in test: ${raw}`);
  return result.value;
};

beforeEach(resetIndexedDb);
afterEach(() => {
  for (const store of opened.splice(0)) store.destroy();
});

describe("YjsWorkspaceStore persistence", () => {
  it("starts empty", async () => {
    expect((await openStore()).list()).toEqual([]);
  });

  it("restores every field of the created pages after a reload", async () => {
    const store = await openStore();
    const parent = store.create({ parentId: null, title: PageTitle.of("Raíz") });
    const child = store.create({ parentId: parent.id, kind: "database" });
    store.setIcon(parent.id, icon("🎨"));

    const reloaded = await reload(store);

    expect(reloaded.list()).toHaveLength(2);
    expect(reloaded.get(parent.id)).toEqual({ ...parent, icon: "🎨" });
    expect(reloaded.get(child.id)).toEqual(child);
  });

  it("restores renames and icon removal without touching other fields", async () => {
    const store = await openStore();
    const page = store.create({ parentId: null, kind: "database" });
    store.setIcon(page.id, icon("🎨"));
    store.rename(page.id, PageTitle.of("Nuevo"));
    store.setIcon(page.id, null);

    const reloaded = await reload(store);

    expect(reloaded.get(page.id)).toEqual({ ...page, title: "Nuevo" });
  });

  it("restores the new parent and position of moved pages", async () => {
    const store = await openStore();
    const parent = store.create({ parentId: null });
    const first = store.create({ parentId: parent.id });
    const second = store.create({ parentId: parent.id });
    const moved = store.create({ parentId: null });
    store.move({
      id: moved.id,
      parentId: parent.id,
      order: orderToInsertAt(orderedSiblings(store.list(), parent.id), 1),
    });

    const reloaded = await reload(store);

    const ids = orderedSiblings(reloaded.list(), parent.id).map((p) => p.id);
    expect(ids).toEqual([first.id, moved.id, second.id]);
  });

  it("removes a page with its descendants, and only those", async () => {
    const store = await openStore();
    const root = store.create({ parentId: null });
    const child = store.create({ parentId: root.id });
    store.create({ parentId: child.id });
    const other = store.create({ parentId: null });
    store.remove(root.id);

    const reloaded = await reload(store);

    expect(reloaded.list().map((p) => p.id)).toEqual([other.id]);
  });

  it("restores missing pages from a backup, keeping the current ones", async () => {
    const store = await openStore();
    const deleted = store.create({ parentId: null, title: PageTitle.of("A") });
    const renamed = store.create({ parentId: null, title: PageTitle.of("B") });
    const backup = store.list();
    store.remove(deleted.id);
    store.rename(renamed.id, PageTitle.of("B2"));

    expect(store.restore(backup)).toBe(1);

    const reloaded = await reload(store);
    expect(reloaded.get(deleted.id)).toEqual(deleted);
    expect(reloaded.get(renamed.id)?.title).toBe("B2");
  });

  it("keeps pages created before the stored state has loaded", async () => {
    const store = await openStore();
    const stored = store.create({ parentId: null });
    store.destroy();

    const early = createYjsWorkspaceStore();
    opened.push(early);
    const created = early.create({ parentId: null });
    await early.ready;
    const reloaded = await reload(early);

    expect(new Set(reloaded.list().map((p) => p.id))).toEqual(
      new Set([stored.id, created.id]),
    );
  });

  it("merges pages created from two open tabs", async () => {
    const tabA = await openStore();
    const tabB = await openStore();
    const a = tabA.create({ parentId: null });
    const b = tabB.create({ parentId: null });
    tabA.destroy();

    const reloaded = await reload(tabB);

    expect(new Set(reloaded.list().map((p) => p.id))).toEqual(
      new Set([a.id, b.id]),
    );
  });

  it("can show and delete pages nested into each other from two tabs", async () => {
    const tabA = await openStore();
    const a = tabA.create({ parentId: null });
    const b = tabA.create({ parentId: null });
    const tabB = await openStore();
    tabA.move({ id: a.id, parentId: b.id, order: a.order });
    tabB.move({ id: b.id, parentId: a.id, order: b.order });
    tabA.destroy();

    const reloaded = await reload(tabB);

    const [root] = buildForest(reloaded.list());
    expect(root.children).toHaveLength(1);
    reloaded.remove(root.children[0].meta.id);
    expect(reloaded.list().map((p) => p.id)).toEqual([root.meta.id]);
  });

  it("loses nothing when y-indexeddb compacts its update log", async () => {
    const store = await openStore();
    const kept = store.create({ parentId: null, title: PageTitle.of("Otra") });
    const page = store.create({ parentId: null });
    for (let i = 1; i <= 600; i++) {
      store.rename(page.id, PageTitle.of(`v${i}`));
    }
    expect(await countStoredUpdates(WORKSPACE_DB)).toBeGreaterThan(500);
    await vi.waitFor(
      async () => {
        expect(await countStoredUpdates(WORKSPACE_DB)).toBeLessThan(10);
      },
      { timeout: 4000, interval: 100 },
    );

    const reloaded = await reload(store);

    expect(reloaded.get(page.id)?.title).toBe("v600");
    expect(reloaded.get(kept.id)).toEqual(kept);
  });

  it("reads legacy or partly invalid records without losing valid pages", async () => {
    const doc = new Y.Doc();
    const persistence = new IndexeddbPersistence(WORKSPACE_DB, doc);
    await persistence.whenSynced;
    const pages = doc.getMap("pages");
    // Written before `icon` and `kind` existed.
    pages.set("old", { id: "old", title: "Vieja", parentId: null, order: "a0" });
    pages.set("bad", { id: "", title: "", parentId: null, order: "a1" });
    await persistence.destroy();

    const store = await openStore();

    expect(store.list()).toEqual([
      {
        id: "old",
        title: "Vieja",
        parentId: null,
        order: "a0",
        icon: null,
        kind: "document",
      },
    ]);
  });
});

describe("YjsWorkspaceStore subscriptions", () => {
  it("notifies on change until unsubscribed, with a stable snapshot", async () => {
    const store = await openStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    const before = store.list();
    expect(store.list()).toBe(before);
    store.create({ parentId: null });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.list()).not.toBe(before);

    unsubscribe();
    store.create({ parentId: null });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("ignores changes to unknown pages", async () => {
    const store = await openStore();
    const page = store.create({ parentId: null });
    store.remove(page.id);

    store.rename(page.id, PageTitle.of("fantasma"));
    store.setIcon(page.id, icon("👻"));
    store.move({ id: page.id, parentId: null, order: page.order });

    expect(store.list()).toEqual([]);
  });
});

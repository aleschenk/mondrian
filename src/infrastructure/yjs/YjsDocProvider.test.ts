// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { PageId } from "@/domain/page/PageId";
import type { DocSession } from "@/domain/ports/DocProvider";
import { countStoredUpdates, resetIndexedDb } from "./testing";
import { createYjsDatabase, readDatabase } from "./YjsDatabase";
import { createYjsDocProvider } from "./YjsDocProvider";

const docs = createYjsDocProvider();
const opened: DocSession[] = [];

const openSession = async (pageId: PageId): Promise<DocSession> => {
  const session = docs.open(pageId);
  opened.push(session);
  await session.whenSynced;
  return session;
};

const write = (session: DocSession, text: string): void => {
  const paragraph = new Y.XmlElement("paragraph");
  paragraph.insert(0, [new Y.XmlText(text)]);
  session.fragment.push([paragraph]);
};

const contentOf = (session: DocSession): string => session.fragment.toString();

beforeEach(resetIndexedDb);
afterEach(() => {
  for (const session of opened.splice(0)) session.destroy();
});

describe("YjsDocProvider", () => {
  it("restores the content when a page is reopened", async () => {
    const pageId = PageId.generate();
    const session = await openSession(pageId);
    write(session, "hola");
    write(session, "mundo");
    session.destroy();

    expect(contentOf(await openSession(pageId))).toBe(
      "<paragraph>hola</paragraph><paragraph>mundo</paragraph>",
    );
  });

  it("keeps each page's content separate", async () => {
    const [idA, idB] = [PageId.generate(), PageId.generate()];
    write(await openSession(idA), "A");

    expect(contentOf(await openSession(idB))).toBe("");
  });

  it("survives a session being closed before it finished loading", async () => {
    const pageId = PageId.generate();
    const session = await openSession(pageId);
    write(session, "hola");
    session.destroy();

    // What React StrictMode does: mount, unmount, mount.
    docs.open(pageId).destroy();

    expect(contentOf(await openSession(pageId))).toBe(
      "<paragraph>hola</paragraph>",
    );
  });

  it("deletes only the given page's content, even while it is open", async () => {
    const [deleted, kept] = [PageId.generate(), PageId.generate()];
    write(await openSession(deleted), "borrar");
    write(await openSession(kept), "conservar");

    await docs.delete(deleted);

    expect(contentOf(await openSession(deleted))).toBe("");
    expect(contentOf(await openSession(kept))).toBe(
      "<paragraph>conservar</paragraph>",
    );
  });

  describe("readText", () => {
    it("reads a document, even while it is open, without its formatting", async () => {
      const pageId = PageId.generate();
      const session = await openSession(pageId);
      write(session, "hola");
      const text = new Y.XmlText("mundo");
      text.format(0, 3, { bold: {} });
      const paragraph = new Y.XmlElement("paragraph");
      paragraph.insert(0, [text]);
      session.fragment.push([paragraph]);

      expect(await docs.readText(pageId)).toBe("hola\nmundo");
    });

    it("reads the visible values of a database", async () => {
      const pageId = PageId.generate();
      const { ydoc } = await openSession(pageId);
      const store = createYjsDatabase(ydoc);
      const [status] = store.getSnapshot().schema;
      if (status.type !== "select") throw new Error("expected a select");
      const rowId = store.addRow(
        new Map([
          [status.id, { type: "select", optionId: status.options[1].id }],
        ]),
      );
      store.setTitle(rowId, "Comprar pan");
      store.destroy();

      expect(await docs.readText(pageId)).toContain("Comprar pan En curso");
    });

    it("leaves nothing behind for a page that was never opened", async () => {
      const pageId = PageId.generate();
      expect(await docs.readText(pageId)).toBe("");
      expect(await indexedDB.databases()).toEqual([]);

      write(await openSession(pageId), "hola");
      expect(await docs.readText(pageId)).toBe("hola");
    });

    it("does not write to the page it reads", async () => {
      const pageId = PageId.generate();
      write(await openSession(pageId), "hola");
      const name = `mondrian:page:${pageId}`;
      const before = await countStoredUpdates(name);
      await docs.readText(pageId);
      expect(await countStoredUpdates(name)).toBe(before);
    });
  });

  describe("create", () => {
    it("has the initial content as soon as the page opens", async () => {
      const [doc, database] = [PageId.generate(), PageId.generate()];
      docs.create(doc, "document");
      docs.create(database, "database");

      expect(contentOf(await openSession(doc))).toMatch(
        /^<blockgroup><blockcontainer id="[^"]+"><paragraph><\/paragraph><\/blockcontainer><\/blockgroup>$/,
      );
      const { ydoc } = await openSession(database);
      expect(readDatabase(ydoc).rows).toHaveLength(2);
    });

    it("stores it even if the page is never opened", async () => {
      const pageId = PageId.generate();
      docs.create(pageId, "database");
      await vi.waitFor(async () =>
        expect(await docs.exportContent(pageId)).not.toHaveLength(2),
      );
    });
  });

  describe("backup", () => {
    it("restores a deleted page", async () => {
      const pageId = PageId.generate();
      const session = await openSession(pageId);
      write(session, "hola");
      session.destroy();
      const content = await docs.exportContent(pageId);
      await docs.delete(pageId);

      await docs.importContents(new Map([[pageId, content]]));

      expect(await docs.readText(pageId)).toBe("hola");
    });

    it("keeps newer changes, and updates the page if it is open", async () => {
      const pageId = PageId.generate();
      const other = createYjsDocProvider();
      const session = await openSession(pageId);
      write(session, "viejo");
      const old = await docs.exportContent(pageId);
      write(session, "nuevo");
      const newer = await docs.exportContent(pageId);

      await docs.importContents(new Map([[pageId, old]]));
      expect(await docs.readText(pageId)).toBe("viejo\nnuevo");

      await other.delete(pageId);
      const open = await openSession(pageId);
      await docs.importContents(new Map([[pageId, newer]]));
      expect(contentOf(open)).toContain("nuevo");
    });

    it("writes nothing if some content is unreadable", async () => {
      const [good, bad] = [PageId.generate(), PageId.generate()];
      write(await openSession(good), "hola");
      const content = await docs.exportContent(good);
      await docs.delete(good);
      const contents = new Map([
        [good, content],
        [bad, new Uint8Array([9, 9, 9])],
      ]);

      await expect(docs.importContents(contents)).rejects.toThrow();
      expect(await docs.readText(good)).toBe("");
    });
  });
});

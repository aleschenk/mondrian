// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { PageId } from "@/domain/page/PageId";
import type { DocSession } from "@/domain/ports/DocProvider";
import { resetIndexedDb } from "./testing";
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
});

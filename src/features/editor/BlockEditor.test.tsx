import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageId } from "@/domain/page/PageId";
import type { DocSession } from "@/domain/ports/DocProvider";
import { BlockEditor } from "@/features/editor/BlockEditor";
import { resetIndexedDb } from "@/infrastructure/yjs/testing";
import { createYjsDocProvider } from "@/infrastructure/yjs/YjsDocProvider";

type TiptapElement = HTMLElement & {
  editor: { commands: { insertContent: (text: string) => boolean } };
};

const docs = createYjsDocProvider();
const opened: DocSession[] = [];

const mountEditor = async (pageId: PageId): Promise<TiptapElement> => {
  const session = docs.open(pageId);
  opened.push(session);
  await session.whenSynced;
  const { container } = render(<BlockEditor session={session} theme="light" />);
  return waitFor(() => {
    const element = container.querySelector<TiptapElement>(".bn-editor");
    if (element === null) throw new Error("editor not mounted");
    return element;
  });
};

const closeAll = (): void => {
  cleanup();
  for (const session of opened.splice(0)) session.destroy();
};

beforeEach(() => {
  resetIndexedDb();
  // jsdom has no matchMedia, which Mantine needs.
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(() => {
  closeAll();
  vi.unstubAllGlobals();
});

// Guards the editor ⇄ Yjs binding: BlockNote silently ignores collaboration
// options it doesn't recognise, and then nothing the user writes is saved.
it("shows what was written after closing and reopening the page", async () => {
  const pageId = PageId.generate();
  const element = await mountEditor(pageId);
  element.editor.commands.insertContent("Hola mundo");
  closeAll();

  await mountEditor(pageId);

  const block = await screen.findByText("Hola mundo");
  expect(block.closest(".bn-editor")).not.toBeNull();
});

it("writes in the block the page was created with, without adding another root", async () => {
  const pageId = PageId.generate();
  docs.create(pageId, "document");
  const element = await mountEditor(pageId);
  element.editor.commands.insertContent("Hola mundo");

  const [session] = opened;
  expect(session.fragment.length).toBe(1);
  expect(session.fragment.toString()).toMatch(/^<blockgroup>.*Hola mundo/);
});

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  fetchSession,
  finishSignOut,
  signOut,
} from "@/infrastructure/auth/session";
import { createLocalPersistence } from "@/infrastructure/composition";
import { resetIndexedDb } from "@/infrastructure/yjs/testing";

const answer = (status: number, body: string): void => {
  vi.stubGlobal("fetch", () => Promise.resolve(new Response(body, { status })));
};

beforeEach(() => {
  resetIndexedDb();
  localStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

const storePage = async (): Promise<void> => {
  const { workspace, docs } = createLocalPersistence();
  await workspace.ready;
  docs.create(workspace.create({ parentId: null }).id, "document");
  await vi.waitFor(async () =>
    expect(await indexedDB.databases()).toHaveLength(2),
  );
};

it("deletes this browser's pages on the load that follows signing out", async () => {
  await storePage();
  await finishSignOut();
  expect(await indexedDB.databases()).toHaveLength(2);

  answer(200, "{}");
  await signOut();
  await finishSignOut();

  expect(await indexedDB.databases()).toEqual([]);
  await storePage();
  await finishSignOut();
  expect(await indexedDB.databases()).toHaveLength(2);
});

it("keeps the pages if the server couldn't end the session", async () => {
  await storePage();
  answer(502, "");
  await expect(signOut()).rejects.toThrow();
  await finishSignOut();
  expect(await indexedDB.databases()).toHaveLength(2);
});

it("lets the app be used when the server doesn't answer", async () => {
  answer(502, "<html>");
  expect(await fetchSession()).toEqual({ kind: "unreachable" });
  answer(200, "<html>");
  expect(await fetchSession()).toEqual({ kind: "unreachable" });
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("no network")));
  expect(await fetchSession()).toEqual({ kind: "unreachable" });
});

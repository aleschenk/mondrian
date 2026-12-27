// @vitest-environment node
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { fileForDoc } from "./docNames.ts";
import { createDocStorage } from "./docStorage.ts";

let dir = "";
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "mondrian-test-"));
});
afterEach(() => rm(dir, { recursive: true }));

it("stores and replaces documents, leaving no temporary files", async () => {
  const storage = await createDocStorage(dir);
  expect(await storage.load("workspace")).toBeNull();
  await storage.store("workspace", new Uint8Array([1, 2, 3]));
  await storage.store("workspace", new Uint8Array([4]));
  expect([...((await storage.load("workspace")) ?? [])]).toEqual([4]);
  expect(await readdir(dir)).toEqual(["workspace.yjs"]);
});

it("fails, instead of returning nothing, if a document can't be read", async () => {
  await writeFile(join(dir, "file"), "");
  const storage = await createDocStorage(dir);
  await rm(dir, { recursive: true });
  await writeFile(dir, "");
  await expect(storage.load("workspace")).rejects.toThrow();
});

it("only accepts the names the app uses", async () => {
  expect(fileForDoc("page:aB3_-x")).toBe("page-aB3_-x.yjs");
  for (const name of ["", "page:", "page:../x", "page:a/b", "../workspace", "page:a\n", "otro"]) {
    expect(fileForDoc(name)).toBeNull();
  }
  const storage = await createDocStorage(dir);
  await expect(storage.store("page:../x", new Uint8Array())).rejects.toThrow();
});

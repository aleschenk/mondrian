// @vitest-environment node
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "@hocuspocus/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as Y from "yjs";
import type { PageId } from "@/domain/page/PageId";
import { PageTitle } from "@/domain/page/PageTitle";
import { createSyncedPersistence } from "@/infrastructure/composition";
import { resetIndexedDb } from "@/infrastructure/yjs/testing";
import { readDatabase } from "@/infrastructure/yjs/YjsDatabase";
import { startSyncServer } from "./syncServer.ts";

const ORIGIN = "http://mondrian.test";
type Device = ReturnType<typeof createSyncedPersistence>;

let dir = "";
let server: Server | null = null;
let port = 0;
const devices: Device[] = [];

const startServer = async (): Promise<void> => {
  server = await startSyncServer({
    dataDir: dir,
    port,
    address: "127.0.0.1",
    origins: [ORIGIN],
    auth: null,
  });
  port = server.address.port;
};
const stopServer = async (): Promise<void> => {
  await server?.destroy();
  server = null;
};

const connect = (): Device => {
  const device = createSyncedPersistence(`ws://127.0.0.1:${port}/sync`);
  devices.push(device);
  return device;
};
/** A device that has never seen the pages: only the server can have them. */
const connectNewDevice = (): Device => {
  for (const device of devices.splice(0)) device.destroy();
  resetIndexedDb();
  return connect();
};
const waitForStatus = (device: Device, status: string): Promise<void> =>
  vi.waitFor(() => expect(device.sync.getStatus()).toBe(status), {
    timeout: 15_000,
    interval: 20,
  });

const write = async (device: Device, id: PageId, text: string): Promise<void> => {
  const session = device.docs.open(id);
  await session.whenSynced;
  const paragraph = new Y.XmlElement("paragraph");
  paragraph.insert(0, [new Y.XmlText(text)]);
  session.fragment.push([paragraph]);
  session.destroy();
};

const NodeWebSocket = globalThis.WebSocket;
/** Node's WebSocket sends no origin, unlike a browser. */
const useOrigin = (origin: string): void => {
  vi.stubGlobal(
    "WebSocket",
    class extends NodeWebSocket {
      constructor(url: string) {
        super(url, { headers: { origin } } as never);
      }
    },
  );
};

beforeEach(async () => {
  resetIndexedDb();
  dir = await mkdtemp(join(tmpdir(), "mondrian-test-"));
  port = 0;
  useOrigin(ORIGIN);
  await startServer();
});
afterEach(async () => {
  for (const device of devices.splice(0)) device.destroy();
  await stopServer();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await rm(dir, { recursive: true });
});

it("brings the pages to a new device, even after the server restarts", async () => {
  const first = connect();
  await waitForStatus(first, "synced");
  const page = first.workspace.create({
    parentId: null,
    title: PageTitle.of("Recetas"),
  });
  first.docs.create(page.id, "document");
  await write(first, page.id, "Torta de limón");
  await waitForStatus(first, "synced");
  await stopServer();
  await startServer();

  const second = connectNewDevice();
  await waitForStatus(second, "synced");

  expect(second.workspace.list()).toEqual([page]);
  // Without opening it: the search and offline use depend on this.
  expect(await second.docs.readText(page.id)).toBe("Torta de limón");
});

it("uploads what was written without a connection", async () => {
  await stopServer();
  const first = connect();
  await first.workspace.ready;
  const page = first.workspace.create({ parentId: null });
  first.docs.create(page.id, "document");
  await write(first, page.id, "sin red");
  expect(first.sync.getStatus()).toBe("offline");
  await startServer();
  await waitForStatus(first, "synced");

  const second = connectNewDevice();
  await waitForStatus(second, "synced");

  expect(await second.docs.readText(page.id)).toBe("sin red");
});

it("shows changes live to whoever has the page open", async () => {
  const a = connect();
  const b = connect();
  await Promise.all([waitForStatus(a, "synced"), waitForStatus(b, "synced")]);
  const page = a.workspace.create({ parentId: null });
  a.docs.create(page.id, "document");
  await vi.waitFor(() => expect(b.workspace.list()).toEqual([page]));
  const session = b.docs.open(page.id);
  await session.whenSynced;

  await write(a, page.id, "en vivo");

  await vi.waitFor(() => expect(session.fragment.toString()).toContain("en vivo"));
  session.destroy();
});

it("creates the initial content of a database only once", async () => {
  const first = connect();
  await waitForStatus(first, "synced");
  const page = first.workspace.create({ parentId: null, kind: "database" });
  first.docs.create(page.id, "database");
  await waitForStatus(first, "synced");
  await vi.waitFor(async () =>
    expect(await readdir(dir)).toContain(`page-${page.id}.yjs`),
  { timeout: 10_000 });

  const second = connectNewDevice();
  const session = second.docs.open(page.id);
  await session.whenSynced;

  expect(readDatabase(session.ydoc).schema).toHaveLength(1);
  expect(readDatabase(session.ydoc).rows).toHaveLength(2);
  session.destroy();
});

it("doesn't let a page that isn't here be edited until it downloads", async () => {
  await stopServer();
  const device = connect();
  const session = device.docs.open("ajena" as PageId);
  let ready = false;
  void session.whenSynced.then(() => {
    ready = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(ready).toBe(false);

  await startServer();
  await session.whenSynced;
  session.destroy();
});

it("doesn't replace a page it can't read, and syncs the others", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await stopServer();
  const device = connect();
  await device.workspace.ready;
  const [bad, good] = [1, 2].map(() => {
    const page = device.workspace.create({ parentId: null });
    device.docs.create(page.id, "document");
    return page;
  });
  await write(device, bad.id, "mala");
  await write(device, good.id, "buena");
  await writeFile(join(dir, `page-${bad.id}.yjs`), "basura");
  await startServer();
  await vi.waitFor(async () => expect(await readdir(dir)).toContain(`page-${good.id}.yjs`), {
    timeout: 10_000,
  });

  expect(device.sync.getStatus()).not.toBe("synced");
  expect(await readFile(join(dir, `page-${bad.id}.yjs`), "utf8")).toBe("basura");
});

it("rejects connections from other websites", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  useOrigin("https://malicioso.example");
  const device = connect();
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(device.sync.getStatus()).toBe("offline");
});

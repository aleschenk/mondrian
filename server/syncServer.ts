import { Server } from "@hocuspocus/server";
import * as Y from "yjs";
import { fileForDoc } from "./docNames.ts";
import { createDocStorage } from "./docStorage.ts";

type Options = Readonly<{
  dataDir: string;
  /** `0` picks a free one. */
  port: number;
  address?: string;
  /** Pages allowed to connect, e.g. `https://mondrian.example.com`. */
  origins: ReadonlyArray<string>;
  stopOnSignals?: boolean;
}>;

/**
 * Relays changes between devices and stores every document. There is no login:
 * whoever reaches it can read and write everything. Checking the origin is what
 * keeps other websites, opened in a browser at home, from connecting to it.
 */
export const startSyncServer = async ({
  dataDir,
  port,
  address,
  origins,
  stopOnSignals = false,
}: Options): Promise<Server> => {
  const storage = await createDocStorage(dataDir);
  const server = new Server({
    port,
    address,
    stopOnSignals,
    quiet: true,
    onUpgrade: ({ request, socket }) => {
      const { origin } = request.headers;
      if (origin !== undefined && origins.includes(origin)) {
        return Promise.resolve();
      }
      console.warn(`Conexión rechazada, origen no permitido: ${origin}`);
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      // An empty rejection tells Hocuspocus the request was already handled.
      return Promise.reject();
    },
    onConnect: ({ documentName }) =>
      fileForDoc(documentName) === null
        ? Promise.reject(new Error("Invalid document name"))
        : Promise.resolve(),
    onLoadDocument: async ({ documentName, document }) => {
      const state = await storage.load(documentName);
      if (state !== null) Y.applyUpdate(document, state);
    },
    onStoreDocument: ({ documentName, document }) =>
      storage.store(documentName, Y.encodeStateAsUpdate(document)),
  });
  await server.listen();
  return server;
};

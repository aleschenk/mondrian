import { Server } from "@hocuspocus/server";
import * as Y from "yjs";
import { createAuth, type AuthOptions } from "./auth.ts";
import { fileForDoc } from "./docNames.ts";
import { createDocStorage } from "./docStorage.ts";
import { createSessions } from "./sessions.ts";

type Options = Readonly<{
  dataDir: string;
  /** `0` picks a free one. */
  port: number;
  address?: string;
  /** Pages allowed to connect, e.g. `https://mondrian.example.com`. */
  origins: ReadonlyArray<string>;
  /** `null` lets anyone who reaches the server read and write everything. */
  auth: AuthOptions | null;
  stopOnSignals?: boolean;
}>;

/**
 * Relays changes between devices and stores every document, for whoever signed
 * in: all of them share the same pages. Checking the origin keeps other
 * websites from connecting with the session of someone who visits them.
 */
export const startSyncServer = async ({
  dataDir,
  port,
  address,
  origins,
  auth: authOptions,
  stopOnSignals = false,
}: Options): Promise<Server> => {
  const storage = await createDocStorage(dataDir);
  const auth = createAuth(authOptions, await createSessions(dataDir), origins);
  const server = new Server({
    port,
    address,
    stopOnSignals,
    quiet: true,
    onRequest: async ({ request, response }) => {
      // An empty rejection tells Hocuspocus the request was already handled.
      if (await auth.handle(request, response)) return Promise.reject();
    },
    onUpgrade: ({ request, socket }) => {
      const { origin } = request.headers;
      if (origin === undefined || !origins.includes(origin)) {
        console.warn(`Conexión rechazada, origen no permitido: ${origin}`);
        socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
        return Promise.reject();
      }
      if (!auth.isSignedIn(request)) {
        socket.end("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
        return Promise.reject();
      }
      return Promise.resolve();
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

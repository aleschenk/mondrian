import type { AuthOptions } from "./auth.ts";
import { createGoogleVerifier } from "./google.ts";
import { startSyncServer } from "./syncServer.ts";

const list = (value: string): ReadonlyArray<string> =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");

const origins = list(process.env.MONDRIAN_ORIGINS ?? "http://localhost:5173");
const dataDir = process.env.MONDRIAN_DATA ?? "data";
const address = process.env.HOST ?? "127.0.0.1";

const readAuth = (): AuthOptions | null => {
  const clientId = process.env.MONDRIAN_GOOGLE_CLIENT_ID ?? "";
  const users = list(process.env.MONDRIAN_USERS ?? "");
  if (clientId !== "" && users.length > 0) {
    return { clientId, users, verify: createGoogleVerifier(clientId) };
  }
  // Never open to the network by a forgotten variable.
  if (clientId !== "" || users.length > 0 || address !== "127.0.0.1") {
    throw new Error("Faltan MONDRIAN_GOOGLE_CLIENT_ID o MONDRIAN_USERS");
  }
  return null;
};
const auth = readAuth();

const server = await startSyncServer({
  dataDir,
  origins,
  auth,
  port: Number(process.env.PORT ?? 8787),
  address,
  stopOnSignals: true,
});
console.log(
  `Sincronización en ${server.webSocketURL}, datos en ${dataDir}, orígenes: ${origins.join(", ")}, ${auth === null ? "sin login" : "con login de Google"}`,
);

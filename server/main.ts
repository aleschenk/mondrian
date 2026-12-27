import { startSyncServer } from "./syncServer.ts";

const origins = (process.env.MONDRIAN_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());
const dataDir = process.env.MONDRIAN_DATA ?? "data";

const server = await startSyncServer({
  dataDir,
  origins,
  port: Number(process.env.PORT ?? 8787),
  address: process.env.HOST ?? "127.0.0.1",
  stopOnSignals: true,
});
console.log(
  `Sincronización en ${server.webSocketURL}, datos en ${dataDir}, orígenes: ${origins.join(", ")}`,
);

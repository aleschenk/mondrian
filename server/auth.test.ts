// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "@hocuspocus/server";
import { generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createGoogleVerifier } from "./google.ts";
import { startSyncServer } from "./syncServer.ts";

const ORIGIN = "https://mondrian.test";
const CLIENT_ID = "app.test";
const { publicKey, privateKey } = await generateKeyPair("RS256");
const other = await generateKeyPair("RS256");

let dir = "";
let server: Server | null = null;

const start = async (users: ReadonlyArray<string>): Promise<void> => {
  await server?.destroy();
  server = await startSyncServer({
    dataDir: dir,
    port: 0,
    address: "127.0.0.1",
    origins: [ORIGIN],
    auth: {
      clientId: CLIENT_ID,
      users,
      verify: createGoogleVerifier(CLIENT_ID, () => Promise.resolve(publicKey)),
    },
  });
};

type Claims = Readonly<{
  email?: string;
  verified?: boolean;
  audience?: string;
  issuer?: string;
  expires?: string;
  key?: CryptoKey;
}>;
const credential = ({
  email = "ana@example.com",
  verified = true,
  audience = CLIENT_ID,
  issuer = "https://accounts.google.com",
  expires = "1h",
  key = privateKey,
}: Claims = {}): Promise<string> =>
  new SignJWT({ email, email_verified: verified })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(key);

const request = (
  path: string,
  { cookie = "", origin = ORIGIN, body }: { cookie?: string; origin?: string; body?: string } = {},
): Promise<Response> =>
  fetch(`http://127.0.0.1:${server?.address.port}${path}`, {
    method: path === "/auth/session" ? "GET" : "POST",
    headers: { cookie, origin },
    body,
  });
const login = async (claims?: Claims, origin?: string): Promise<Response> =>
  request("/auth/login", {
    origin,
    body: JSON.stringify({ credential: await credential(claims) }),
  });
const cookieOf = (response: Response): string =>
  (response.headers.get("set-cookie") ?? "").split(";")[0];

const canSync = (cookie: string): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = new WebSocket(
      `ws://127.0.0.1:${server?.address.port}/sync`,
      { headers: { origin: ORIGIN, cookie } } as never,
    );
    socket.onopen = () => {
      socket.close();
      resolve(true);
    };
    socket.onerror = () => resolve(false);
  });

beforeEach(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  dir = await mkdtemp(join(tmpdir(), "mondrian-auth-"));
  await start(["Ana@example.com"]);
});
afterEach(async () => {
  await server?.destroy();
  server = null;
  vi.restoreAllMocks();
  await rm(dir, { recursive: true });
});

it("only syncs with a session, which survives a restart", async () => {
  expect(await canSync("")).toBe(false);
  expect(await canSync("mondrian_session=inventada")).toBe(false);
  const signedOut = await request("/auth/session");
  expect(signedOut.status).toBe(401);
  expect(await signedOut.json()).toEqual({ clientId: CLIENT_ID, origins: [ORIGIN] });

  const response = await login();
  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toMatch(/HttpOnly; SameSite=Strict; Secure/);
  const cookie = cookieOf(response);
  await start(["ana@example.com"]);

  expect(await canSync(cookie)).toBe(true);
  expect(await (await request("/auth/session", { cookie })).json()).toEqual({
    email: "ana@example.com",
  });
  const token = cookie.split("=")[1];
  expect(await readFile(join(dir, "sessions.json"), "utf8")).not.toContain(token);
});

it("ends the session on sign out", async () => {
  const cookie = cookieOf(await login());
  expect((await request("/auth/logout", { cookie, origin: "https://otro.test" })).status).toBe(403);
  expect(await canSync(cookie)).toBe(true);

  expect((await request("/auth/logout", { cookie })).status).toBe(200);
  expect(await canSync(cookie)).toBe(false);
});

it("ends the sessions of whoever is removed from the list", async () => {
  const cookie = cookieOf(await login());
  await start(["beto@example.com"]);
  expect(await canSync(cookie)).toBe(false);
});

it("ends a session unused for months", async () => {
  const cookie = cookieOf(await login());
  const now = Date.now();
  vi.spyOn(Date, "now").mockReturnValue(now + 91 * 24 * 60 * 60_000);
  expect((await request("/auth/session", { cookie })).status).toBe(401);
});

it("rejects accounts that aren't on the list", async () => {
  const response = await login({ email: "intruso@example.com" });
  expect(response.status).toBe(403);
  expect(response.headers.get("set-cookie")).toBeNull();
});

it.each<[string, Claims]>([
  ["signed by someone else", { key: other.privateKey }],
  ["issued for another app", { audience: "otra.test" }],
  ["from another issuer", { issuer: "https://malicioso.example" }],
  ["expired", { expires: "-1m" }],
  ["with an unverified email", { verified: false }],
])("rejects a credential %s", async (_name, claims) => {
  const response = await login(claims);
  expect(response.status).toBe(401);
  expect(response.headers.get("set-cookie")).toBeNull();
});

it("rejects malformed requests and other websites", async () => {
  for (const body of ["", "null", "{}", "x".repeat(20_000)]) {
    expect((await request("/auth/login", { body })).status).toBe(401);
  }
  expect((await login({}, "https://otro.test")).status).toBe(403);
});

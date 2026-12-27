import type { IncomingMessage, ServerResponse } from "node:http";
import type { VerifyCredential } from "./google.ts";
import type { Sessions } from "./sessions.ts";

const COOKIE = "mondrian_session";
/** The longest browsers allow. The server ends unused sessions much earlier. */
const COOKIE_SECONDS = 400 * 24 * 60 * 60;
const MAX_BODY = 16 * 1024;

export type AuthOptions = Readonly<{
  clientId: string;
  /** Emails that may sign in. Everyone else is rejected. */
  users: ReadonlyArray<string>;
  verify: VerifyCredential;
}>;

export interface Auth {
  isSignedIn(request: IncomingMessage): boolean;
  /** Answers `/auth/*`. Returns false for any other request. */
  handle(request: IncomingMessage, response: ServerResponse): Promise<boolean>;
}

const readToken = ({ headers }: IncomingMessage): string | null => {
  for (const part of (headers.cookie ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === COOKIE && value) return value;
  }
  return null;
};

const readBody = async (request: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error("Body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
};

const readCredential = async (request: IncomingMessage): Promise<string> => {
  const body = JSON.parse(await readBody(request)) as {
    credential?: unknown;
  } | null;
  if (typeof body?.credential !== "string") throw new Error("No credential");
  return body.credential;
};

const reply = (
  response: ServerResponse,
  status: number,
  body: unknown,
  cookie?: string,
): void => {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...(cookie === undefined ? {} : { "Set-Cookie": cookie }),
  });
  response.end(JSON.stringify(body));
};

/** `options: null` leaves the server open, only for development. */
export const createAuth = (
  options: AuthOptions | null,
  sessions: Sessions,
  origins: ReadonlyArray<string>,
): Auth => {
  const users = new Set(options?.users.map((user) => user.toLowerCase()));

  const findUser = (request: IncomingMessage): string | null => {
    const token = readToken(request);
    const email = token === null ? null : sessions.find(token);
    // Checked every time: removing someone from the list ends their sessions.
    return email !== null && users.has(email) ? email : null;
  };

  const cookie = (origin: string, value: string, maxAge: number): string =>
    [
      `${COOKIE}=${value}`,
      "Path=/",
      `Max-Age=${maxAge}`,
      "HttpOnly",
      "SameSite=Strict",
      ...(origin.startsWith("https:") ? ["Secure"] : []),
    ].join("; ");

  const signIn = async (
    { verify }: AuthOptions,
    origin: string,
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> => {
    let email: string;
    try {
      email = (await verify(await readCredential(request))).toLowerCase();
    } catch (error) {
      console.warn("Inicio de sesión inválido:", (error as Error).message);
      return reply(response, 401, { error: "invalid" });
    }
    if (!users.has(email)) {
      console.warn("Inicio de sesión de una cuenta no autorizada");
      return reply(response, 403, { error: "not-allowed" });
    }
    const token = await sessions.create(email);
    reply(response, 200, { email }, cookie(origin, token, COOKIE_SECONDS));
  };

  const route = async (
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> => {
    const { method, url } = request;
    if (method === "GET" && url === "/auth/session") {
      if (options === null) return reply(response, 200, { email: null });
      const email = findUser(request);
      return email === null
        ? reply(response, 401, { clientId: options.clientId, origins })
        : reply(response, 200, { email });
    }
    if (options === null || method !== "POST") {
      return reply(response, 404, { error: "not-found" });
    }
    const { origin } = request.headers;
    // Other websites must not be able to sign anyone in or out.
    if (origin === undefined || !origins.includes(origin)) {
      return reply(response, 403, { error: "origin" });
    }
    if (url === "/auth/login") {
      return signIn(options, origin, request, response);
    }
    if (url === "/auth/logout") {
      const token = readToken(request);
      if (token !== null) await sessions.remove(token);
      return reply(response, 200, {}, cookie(origin, "", 0));
    }
    reply(response, 404, { error: "not-found" });
  };

  return {
    isSignedIn: (request) => options === null || findUser(request) !== null,
    handle: async (request, response) => {
      if (!request.url?.startsWith("/auth/")) return false;
      try {
        await route(request, response);
      } catch (error) {
        console.error("Error al atender el inicio de sesión", error);
        if (!response.headersSent) reply(response, 500, { error: "server" });
      }
      return true;
    },
  };
};

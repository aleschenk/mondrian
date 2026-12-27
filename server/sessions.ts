import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { writeAtomic } from "./writeAtomic.ts";

const DAY_MS = 24 * 60 * 60_000;
/** A session ends after this long without being used. */
const MAX_IDLE_MS = 90 * DAY_MS;

type Session = Readonly<{ email: string; usedAt: number }>;

export interface Sessions {
  /** Returns the token that identifies the new session. */
  create(email: string): Promise<string>;
  /** Email of whoever the token belongs to, or `null` if it's not valid. */
  find(token: string): string | null;
  remove(token: string): Promise<void>;
}

/** What's stored can't be used to sign in: tokens are kept hashed. */
const hash = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

const load = async (path: string): Promise<Map<string, Session>> => {
  try {
    const entries = JSON.parse(await readFile(path, "utf8")) as Record<
      string,
      Session
    >;
    return new Map(Object.entries(entries));
  } catch (error) {
    // Losing the sessions only means having to sign in again.
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("No se pudieron leer las sesiones, se empieza de cero", error);
    }
    return new Map();
  }
};

/** Sessions survive restarts, in a file next to the documents. */
export const createSessions = async (dir: string): Promise<Sessions> => {
  await mkdir(dir, { recursive: true });
  const path = join(dir, "sessions.json");
  const sessions = await load(path);

  let saving = Promise.resolve();
  const save = (): Promise<void> => {
    const result = saving.then(() => {
      for (const [key, { usedAt }] of sessions) {
        if (Date.now() - usedAt > MAX_IDLE_MS) sessions.delete(key);
      }
      return writeAtomic(
        path,
        JSON.stringify(Object.fromEntries(sessions)),
        0o600,
      );
    });
    saving = result.catch(() => undefined);
    return result;
  };

  return {
    create: async (email) => {
      const token = randomBytes(32).toString("base64url");
      sessions.set(hash(token), { email, usedAt: Date.now() });
      await save();
      return token;
    },
    find: (token) => {
      const key = hash(token);
      const session = sessions.get(key);
      if (session === undefined) return null;
      const idle = Date.now() - session.usedAt;
      if (idle > MAX_IDLE_MS) return null;
      if (idle > DAY_MS) {
        sessions.set(key, { ...session, usedAt: Date.now() });
        save().catch((error: unknown) =>
          console.error("No se pudo guardar la sesión", error),
        );
      }
      return session.email;
    },
    remove: async (token) => {
      if (sessions.delete(hash(token))) await save();
    },
  };
};

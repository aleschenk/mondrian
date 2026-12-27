/** Whether this browser may sync with the server. */
export type Session =
  /** `email: null` if the server asks for no login. */
  | Readonly<{ kind: "signed-in"; email: string | null }>
  | Readonly<{
      kind: "signed-out";
      clientId: string;
      /** Addresses from which signing in is possible. */
      origins: ReadonlyArray<string>;
    }>
  | Readonly<{ kind: "unreachable" }>;

export type SignInResult = "ok" | "not-allowed" | "failed";

const WIPE_KEY = "mondrian:wipe";
const CHANNEL = "mondrian:session";
const DB_PREFIX = "mondrian:";

export const fetchSession = async (): Promise<Session> => {
  try {
    const response = await fetch("/auth/session", {
      signal: AbortSignal.timeout(5_000),
    });
    if (response.ok) {
      const { email } = (await response.json()) as { email: string | null };
      return { kind: "signed-in", email };
    }
    if (response.status === 401) {
      const { clientId, origins } = (await response.json()) as {
        clientId: string;
        origins: ReadonlyArray<string>;
      };
      return { kind: "signed-out", clientId, origins };
    }
  } catch {
    // No network, or something else answered: work with what's stored here.
  }
  return { kind: "unreachable" };
};

export const signIn = async (credential: string): Promise<SignInResult> => {
  try {
    const response = await fetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential }),
    });
    if (response.ok) return "ok";
    return response.status === 403 ? "not-allowed" : "failed";
  } catch {
    return "failed";
  }
};

/**
 * Ends the session. The pages stored here are deleted by the next load (see
 * `finishSignOut`), when no page is open and nothing can write them again.
 * Rejects, changing nothing, if the server can't be reached.
 */
export const signOut = async (): Promise<void> => {
  const response = await fetch("/auth/logout", { method: "POST" });
  if (!response.ok) throw new Error(`Sign out failed: ${response.status}`);
  localStorage.setItem(WIPE_KEY, "1");
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage("signed-out");
  channel.close();
};

/** Calls back when the session is closed in another tab. */
export const onSignedOutElsewhere = (listener: () => void): void => {
  new BroadcastChannel(CHANNEL).onmessage = listener;
};

const deleteDatabase = (name: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`could not delete ${name}`));
  });

/** Delete this browser's copy of the pages if the session was closed. */
export const finishSignOut = async (): Promise<void> => {
  if (localStorage.getItem(WIPE_KEY) === null) return;
  const databases = await indexedDB.databases();
  await Promise.all(
    databases
      .map(({ name }) => name ?? "")
      .filter((name) => name.startsWith(DB_PREFIX))
      .map(deleteDatabase),
  );
  localStorage.removeItem(WIPE_KEY);
};

import { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";
import type { PageId } from "@/domain/page/PageId";
import type { SyncStatus, SyncStatusSource } from "@/domain/ports/SyncStatus";
import type { WorkspaceStore } from "@/domain/ports/WorkspaceStore";
import type {
  SyncConnection,
  SyncedDoc,
} from "@/infrastructure/sync/SyncConnection";

/** Name of the page tree's document on the server (see `server/docNames.ts`). */
const WORKSPACE_NAME = "workspace";
const PAGES_AT_ONCE = 4;
/** How often to fetch what other devices wrote in pages not open here. */
const REFRESH_MS = 5 * 60_000;

type Options = Readonly<{
  connection: SyncConnection;
  workspace: WorkspaceStore;
  workspaceDoc: Y.Doc;
  syncPage: (pageId: PageId) => Promise<void>;
}>;

export interface WorkspaceSync extends SyncStatusSource {
  destroy(): void;
}

/**
 * Keeps the page tree and *every* page in sync, not just the open one, so the
 * search and offline use cover all of them.
 *
 * On each connection, the pages known here are exchanged first and the tree
 * later: another device never sees a page whose content isn't on the server.
 */
export const syncWorkspace = ({
  connection,
  workspace,
  workspaceDoc,
  syncPage,
}: Options): WorkspaceSync => {
  let status: SyncStatus = "offline";
  const listeners = new Set<() => void>();
  const setStatus = (next: SyncStatus): void => {
    if (status === next) return;
    status = next;
    for (const listener of listeners) listener();
  };

  /** What belongs to the current connection; replaced on each one. */
  let current: { tree?: SyncedDoc; done: Set<PageId>; failed: boolean } | null =
    null;
  let running: Promise<void> | null = null;

  const syncMissingPages = async (
    session: NonNullable<typeof current>,
  ): Promise<void> => {
    const next = (): PageId | undefined =>
      workspace.list().find(({ id }) => !session.done.has(id))?.id;
    const worker = async (): Promise<void> => {
      for (let id = next(); id !== undefined; id = next()) {
        if (current !== session) return;
        session.done.add(id);
        try {
          await syncPage(id);
        } catch (error) {
          // One bad page must not stop the others. It's retried on refresh.
          session.failed = true;
          console.warn("No se pudo sincronizar la página", id, error);
        }
      }
    };
    await Promise.all(Array.from({ length: PAGES_AT_ONCE }, worker));
  };

  const run = async (session: NonNullable<typeof current>): Promise<void> => {
    await workspace.ready;
    setStatus("syncing");
    await syncMissingPages(session);
    if (current !== session) return;
    session.tree ??= connection.sync(
      WORKSPACE_NAME,
      workspaceDoc,
      // The server drops connections where nobody sends presence.
      new Awareness(workspaceDoc),
    );
    await session.tree.whenExchanged;
    // Pages that only the server knew about.
    await syncMissingPages(session);
    if (current === session) setStatus(session.failed ? "incomplete" : "synced");
  };

  /** Run now, or once more after the current run. */
  const schedule = (): void => {
    const session = current;
    if (session === null) return;
    const previous = running ?? Promise.resolve();
    const mine: Promise<void> = previous
      .then(() => (current === session ? run(session) : undefined))
      .finally(() => {
        if (running === mine) running = null;
      });
    running = mine;
  };

  const onConnectionChange = (): void => {
    current?.tree?.destroy();
    current = null;
    running = null;
    if (connection.isConnected()) {
      current = { done: new Set(), failed: false };
      schedule();
    } else {
      setStatus("offline");
    }
  };

  const unsubscribeConnection = connection.onChange(onConnectionChange);
  const unsubscribeWorkspace = workspace.subscribe(() => {
    const session = current;
    if (session?.tree === undefined) return;
    if (workspace.list().some(({ id }) => !session.done.has(id))) schedule();
  });
  const refresh = setInterval(() => {
    if (current === null || running !== null) return;
    current.done.clear();
    current.failed = false;
    schedule();
  }, REFRESH_MS);
  onConnectionChange();

  return {
    getStatus: () => status,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    destroy: () => {
      clearInterval(refresh);
      unsubscribeConnection();
      unsubscribeWorkspace();
      current?.tree?.destroy();
      current = null;
      listeners.clear();
    },
  };
};

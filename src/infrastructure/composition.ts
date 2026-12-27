import * as Y from "yjs";
import type { DocProvider } from "@/domain/ports/DocProvider";
import type { SyncStatusSource } from "@/domain/ports/SyncStatus";
import type { WorkspaceStore } from "@/domain/ports/WorkspaceStore";
import { createSyncConnection } from "@/infrastructure/sync/SyncConnection";
import { syncWorkspace } from "@/infrastructure/sync/syncWorkspace";
import { createYjsDocProvider } from "@/infrastructure/yjs/YjsDocProvider";
import { createYjsWorkspaceStore } from "@/infrastructure/yjs/YjsWorkspaceStore";

/** The set of persistence ports the application depends on. */
export type Persistence = Readonly<{
  workspace: WorkspaceStore;
  docs: DocProvider;
  sync: SyncStatusSource;
}>;

/** Pages live only in this browser. */
export const createLocalPersistence = (): Persistence => ({
  workspace: createYjsWorkspaceStore(),
  docs: createYjsDocProvider(),
  sync: { getStatus: () => "local", subscribe: () => () => undefined },
});

/**
 * Pages live in this browser and are kept in sync with the server at `url`.
 * Lives as long as the app; `destroy` is for tests.
 */
export const createSyncedPersistence = (
  url: string,
): Persistence & Readonly<{ destroy: () => void }> => {
  const connection = createSyncConnection(url);
  const workspaceDoc = new Y.Doc();
  const workspace = createYjsWorkspaceStore(workspaceDoc);
  const docs = createYjsDocProvider(connection);
  const sync = syncWorkspace({
    connection,
    workspace,
    workspaceDoc,
    syncPage: docs.syncPage,
  });
  return {
    workspace,
    docs,
    sync,
    destroy: () => {
      sync.destroy();
      workspace.destroy();
      connection.destroy();
    },
  };
};

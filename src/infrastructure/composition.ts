import type { DocProvider } from "@/domain/ports/DocProvider";
import type { WorkspaceStore } from "@/domain/ports/WorkspaceStore";
import { createYjsDocProvider } from "@/infrastructure/yjs/YjsDocProvider";
import { createYjsWorkspaceStore } from "@/infrastructure/yjs/YjsWorkspaceStore";

/** The set of persistence ports the application depends on. */
export type Persistence = Readonly<{
  workspace: WorkspaceStore;
  docs: DocProvider;
}>;

/**
 * Composition root for the local-first implementation. Swapping this for a
 * `createRemotePersistence()` (Go API + y-websocket) is the only change needed
 * to move persistence and real-time collaboration server-side.
 */
export const createLocalPersistence = (): Persistence => ({
  workspace: createYjsWorkspaceStore(),
  docs: createYjsDocProvider(),
});

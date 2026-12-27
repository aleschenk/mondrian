/**
 * - `local`: there is no server, pages live only in this browser.
 * - `offline`: the server can't be reached; changes wait in this browser.
 * - `syncing`: exchanging changes with the server.
 * - `incomplete`: connected, but some page could not be exchanged.
 * - `synced`: every page is up to date on both sides.
 */
export type SyncStatus =
  "local" | "offline" | "syncing" | "incomplete" | "synced";

/** Port to observe how in sync this device is with the server. */
export interface SyncStatusSource {
  getStatus(): SyncStatus;
  subscribe(listener: () => void): () => void;
}

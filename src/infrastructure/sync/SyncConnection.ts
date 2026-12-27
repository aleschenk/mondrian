import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from "@hocuspocus/provider";
import type { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";

/** A document being kept in sync with the server. */
export interface SyncedDoc {
  /** Resolves once the server's version has been downloaded. */
  readonly whenDownloaded: Promise<void>;
  /** Resolves once, besides, the server confirmed it has everything we had. */
  readonly whenExchanged: Promise<void>;
  destroy(): void;
}

/** One websocket to the server, shared by every document. */
export interface SyncConnection {
  isConnected(): boolean;
  /** Called on every connection and disconnection. */
  onChange(listener: () => void): () => void;
  /** `awareness: null` for documents nobody is looking at. */
  sync(name: string, ydoc: Y.Doc, awareness: Awareness | null): SyncedDoc;
  destroy(): void;
}

export const createSyncConnection = (url: string): SyncConnection => {
  let connected = false;
  const listeners = new Set<() => void>();
  const setConnected = (value: boolean): void => {
    if (connected === value) return;
    connected = value;
    for (const listener of listeners) listener();
  };
  const socket = new HocuspocusProviderWebsocket({
    url,
    maxDelay: 10_000,
    onOpen: () => setConnected(true),
    onClose: () => setConnected(false),
  });

  return {
    isConnected: () => connected,
    onChange: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    sync: (name, ydoc, awareness) => {
      let onDownloaded = (): void => undefined;
      let onExchanged = (): void => undefined;
      const whenDownloaded = new Promise<void>((resolve) => {
        onDownloaded = resolve;
      });
      const whenExchanged = new Promise<void>((resolve) => {
        onExchanged = resolve;
      });
      const provider = new HocuspocusProvider({
        name,
        document: ydoc,
        awareness,
        websocketProvider: socket,
        // Lets the same page be open and syncing in the background at once.
        sessionAwareness: true,
        onSynced: () => {
          onDownloaded();
          if (!provider.hasUnsyncedChanges) onExchanged();
        },
        onUnsyncedChanges: ({ number }) => {
          if (number === 0 && provider.isSynced) onExchanged();
        },
      });
      provider.attach();
      return {
        whenDownloaded,
        whenExchanged,
        destroy: () => provider.destroy(),
      };
    },
    destroy: () => {
      listeners.clear();
      socket.destroy();
    },
  };
};

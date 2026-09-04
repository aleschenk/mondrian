import { useEffect, useState } from "react";
import { useDocProvider } from "@/app/persistence/PersistenceContext";
import type { PageId } from "@/domain/page/PageId";
import type { DocSession } from "@/domain/ports/DocProvider";

type ReadySession = Readonly<{ pageId: PageId; session: DocSession }>;

/**
 * Open the content document for a page, hydrate it from local persistence, and
 * tear it down on unmount or page change. Returns `null` until the document for
 * the *current* `pageId` has synced — so the editor only ever mounts against a
 * fully hydrated doc, and never against a stale/destroyed session (including
 * under React StrictMode's double-mount).
 */
export const useDocSession = (pageId: PageId): ReadySession | null => {
  const docs = useDocProvider();
  const [ready, setReady] = useState<ReadySession | null>(null);

  useEffect(() => {
    const session = docs.open(pageId);
    let active = true;
    void session.whenSynced.then(() => {
      if (active) setReady({ pageId, session });
    });
    return () => {
      active = false;
      session.destroy();
    };
  }, [docs, pageId]);

  return ready !== null && ready.pageId === pageId ? ready : null;
};

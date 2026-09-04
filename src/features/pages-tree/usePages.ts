import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useWorkspace } from "@/app/persistence/PersistenceContext";
import type { PageMeta } from "@/domain/page/PageMeta";
import { buildForest, type PageNode } from "@/domain/page/PageTree";

/** Live, flat list of pages bound to the workspace store. */
export const usePages = (): ReadonlyArray<PageMeta> => {
  const workspace = useWorkspace();
  return useSyncExternalStore(workspace.subscribe, workspace.list);
};

/** Live page hierarchy, derived purely from the flat list. */
export const usePageForest = (): ReadonlyArray<PageNode> => {
  const pages = usePages();
  return useMemo(() => buildForest(pages), [pages]);
};

/** Whether the workspace has finished loading its persisted state. */
export const useWorkspaceReady = (): boolean => {
  const workspace = useWorkspace();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void workspace.ready.then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [workspace]);
  return ready;
};

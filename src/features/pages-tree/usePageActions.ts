import { useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  useDocProvider,
  useWorkspace,
} from "@/app/persistence/PersistenceContext";
import type { FractionalOrder } from "@/domain/page/FractionalOrder";
import type { IconEmoji } from "@/domain/page/IconEmoji";
import type { PageId } from "@/domain/page/PageId";
import type { PageKind } from "@/domain/page/PageKind";
import type { PageTitle } from "@/domain/page/PageTitle";
import { collectSubtreeIds } from "@/domain/page/PageTree";

/**
 * Compound page operations that span the workspace store and the document
 * provider (e.g. deletion removes both the metadata subtree and the content
 * documents). Keeping this coordination in one place keeps the ports focused.
 */
export const usePageActions = () => {
  const workspace = useWorkspace();
  const docs = useDocProvider();
  const navigate = useNavigate();

  const createPage = useCallback(
    (parentId: PageId | null = null, kind: PageKind = "document"): PageId => {
      const page = workspace.create({ parentId, kind });
      docs.create(page.id, kind);
      void navigate({ to: "/page/$pageId", params: { pageId: page.id } });
      return page.id;
    },
    [workspace, docs, navigate],
  );

  const renamePage = useCallback(
    (id: PageId, title: PageTitle): void => {
      workspace.rename(id, title);
    },
    [workspace],
  );

  const setIcon = useCallback(
    (id: PageId, icon: IconEmoji | null): void => {
      workspace.setIcon(id, icon);
    },
    [workspace],
  );

  const deletePage = useCallback(
    async (id: PageId): Promise<void> => {
      const removed = collectSubtreeIds(workspace.list(), id);
      workspace.remove(id);
      await Promise.all(removed.map((pageId) => docs.delete(pageId)));
    },
    [workspace, docs],
  );

  const movePage = useCallback(
    (id: PageId, parentId: PageId | null, order: FractionalOrder): void => {
      workspace.move({ id, parentId, order });
    },
    [workspace],
  );

  return { createPage, renamePage, setIcon, deletePage, movePage };
};

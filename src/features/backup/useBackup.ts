import { useCallback } from "react";
import {
  useDocProvider,
  useWorkspace,
} from "@/app/persistence/PersistenceContext";
import { Backup, type BackupError } from "@/domain/backup/Backup";
import { err, ok, type Result } from "@/domain/shared/Result";

export type ImportSummary = Readonly<{ added: number; existing: number }>;

/** Save every page to a file, and bring them back. */
export const useBackup = () => {
  const workspace = useWorkspace();
  const docs = useDocProvider();

  const exportAll = useCallback(async (): Promise<string> => {
    await workspace.ready;
    const pages = await Promise.all(
      workspace.list().map(async (meta) => ({
        meta,
        content: await docs.exportContent(meta.id),
      })),
    );
    return Backup.serialize(pages, new Date());
  }, [workspace, docs]);

  const importAll = useCallback(
    async (text: string): Promise<Result<ImportSummary, BackupError>> => {
      const pages = Backup.parse(text);
      if (!pages.ok) return pages;
      await workspace.ready;
      try {
        // Content first: a page never shows up without it.
        await docs.importContents(
          new Map(pages.value.map(({ meta, content }) => [meta.id, content])),
        );
      } catch {
        return err({ kind: "Damaged" });
      }
      const added = workspace.restore(pages.value.map(({ meta }) => meta));
      return ok({ added, existing: pages.value.length - added });
    },
    [workspace, docs],
  );

  return { exportAll, importAll };
};

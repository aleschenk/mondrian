import { useEffect, useState } from "react";
import { useDocProvider } from "@/app/persistence/PersistenceContext";
import type { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";

/** The text of every page, read each time it's `enabled`; `null` while loading. */
export const usePageContents = (
  pages: ReadonlyArray<PageMeta>,
  enabled: boolean,
): ReadonlyMap<PageId, string> | null => {
  const docs = useDocProvider();
  const [contents, setContents] = useState<ReadonlyMap<PageId, string> | null>(
    null,
  );

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    // A page that can't be read shouldn't break the search for the others.
    const read = async ({ id }: PageMeta): Promise<[PageId, string]> => [
      id,
      await docs.readText(id).catch(() => ""),
    ];
    void Promise.all(pages.map(read)).then((entries) => {
      if (active) setContents(new Map(entries));
    });
    return () => {
      active = false;
      setContents(null);
    };
  }, [docs, pages, enabled]);

  return contents;
};

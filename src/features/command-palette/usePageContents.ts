import { useEffect, useState } from "react";
import { useDocProvider } from "@/app/persistence/PersistenceContext";
import type { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";

const NONE: ReadonlyMap<PageId, string> = new Map();

/** The text of every page, read when `enabled`. Empty until it has loaded. */
export const usePageContents = (
  pages: ReadonlyArray<PageMeta>,
  enabled: boolean,
): ReadonlyMap<PageId, string> => {
  const docs = useDocProvider();
  const [contents, setContents] = useState(NONE);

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
    };
  }, [docs, pages, enabled]);

  return contents;
};

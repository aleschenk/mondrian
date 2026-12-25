import type { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";
import { PageTitle } from "@/domain/page/PageTitle";

/** The text around a match, split so the UI can highlight it. */
export type Snippet = Readonly<{ before: string; match: string; after: string }>;

export type SearchResult = Readonly<{
  page: PageMeta;
  /** Present when the match needed the page's content, not just its title. */
  snippet: Snippet | null;
}>;

const CONTEXT = 40;

/**
 * Ignore case and accents. Folds one UTF-16 unit into exactly one, so positions
 * in the folded text are valid in the (NFC) original.
 */
const fold = (nfc: string): string => {
  let folded = "";
  for (let i = 0; i < nfc.length; i++) {
    folded += nfc[i].normalize("NFD")[0].toLowerCase()[0];
  }
  return folded;
};

const snippetAt = (text: string, start: number, length: number): Snippet => {
  const from = Math.max(0, start - CONTEXT);
  const to = Math.min(text.length, start + length + CONTEXT);
  const flat = (part: string): string => part.replace(/\s+/g, " ");
  return {
    before: (from > 0 ? "…" : "") + flat(text.slice(from, start)),
    match: text.slice(start, start + length),
    after: flat(text.slice(start + length, to)) + (to < text.length ? "…" : ""),
  };
};

/**
 * Pages containing every word of the query in their title or content, title
 * matches first. An empty query returns every page.
 */
export const searchPages = (
  pages: ReadonlyArray<PageMeta>,
  contents: ReadonlyMap<PageId, string>,
  query: string,
): ReadonlyArray<SearchResult> => {
  const terms = fold(query.normalize("NFC")).split(/\s+/).filter(Boolean);
  const byTitle: SearchResult[] = [];
  const byContent: SearchResult[] = [];
  for (const page of pages) {
    const title = fold(PageTitle.display(page.title).normalize("NFC"));
    const missing = terms.filter((term) => !title.includes(term));
    if (missing.length === 0) {
      byTitle.push({ page, snippet: null });
      continue;
    }
    const content = (contents.get(page.id) ?? "").normalize("NFC");
    const folded = fold(content);
    if (missing.every((term) => folded.includes(term))) {
      const [term] = missing;
      byContent.push({
        page,
        snippet: snippetAt(content, folded.indexOf(term), term.length),
      });
    }
  }
  return [...byTitle, ...byContent];
};

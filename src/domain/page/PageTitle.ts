import type { Brand } from "@/domain/shared/Brand";

/** A page's title. May be empty; the empty case is rendered as "Untitled". */
export type PageTitle = Brand<string, "PageTitle">;

const UNTITLED = "Untitled";

export const PageTitle = {
  of: (raw: string): PageTitle => raw as PageTitle,
  empty: (): PageTitle => "" as PageTitle,
  isEmpty: (title: PageTitle): boolean => title.trim().length === 0,
  /** Human-facing label, falling back to "Untitled" for empty titles. */
  display: (title: PageTitle): string =>
    title.trim().length > 0 ? title : UNTITLED,
} as const;

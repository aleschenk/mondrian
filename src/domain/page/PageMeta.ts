import type { FractionalOrder } from "@/domain/page/FractionalOrder";
import type { IconEmoji } from "@/domain/page/IconEmoji";
import type { PageId } from "@/domain/page/PageId";
import type { PageKind } from "@/domain/page/PageKind";
import type { PageTitle } from "@/domain/page/PageTitle";

/**
 * Metadata describing a page's place in the workspace tree. The page's block
 * *content* lives separately in its own Yjs document (see `DocProvider`).
 */
export type PageMeta = Readonly<{
  id: PageId;
  title: PageTitle;
  /** `null` means a top-level (root) page. */
  parentId: PageId | null;
  /** Ordering key among siblings sharing the same `parentId`. */
  order: FractionalOrder;
  /** Optional emoji icon; `null` falls back to a default document icon. */
  icon: IconEmoji | null;
  /** Whether the page holds block content or a database. */
  kind: PageKind;
}>;

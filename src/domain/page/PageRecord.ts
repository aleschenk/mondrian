import { FractionalOrder } from "@/domain/page/FractionalOrder";
import { IconEmoji } from "@/domain/page/IconEmoji";
import { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";
import { PageTitle } from "@/domain/page/PageTitle";

/** Plain JSON shape of a page, as stored in the workspace and in backups. */
export type PageRecord = Readonly<{
  id: string;
  title: string;
  parentId: string | null;
  order: string;
  icon: string | null;
  kind: string;
}>;

const optionalString = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

export const PageRecord = {
  fromMeta: (meta: PageMeta): PageRecord => ({
    id: meta.id,
    title: meta.title,
    parentId: meta.parentId,
    order: meta.order,
    icon: meta.icon,
    kind: meta.kind,
  }),
  /** Back to a domain value; `null` if the record is invalid. */
  toMeta: (record: unknown): PageMeta | null => {
    if (typeof record !== "object" || record === null) return null;
    const raw = record as Readonly<Record<string, unknown>>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.title !== "string" ||
      typeof raw.order !== "string"
    ) {
      return null;
    }
    const id = PageId.fromString(raw.id);
    if (!id.ok) return null;
    const rawParent = optionalString(raw.parentId);
    const parent = rawParent === null ? null : PageId.fromString(rawParent);
    if (parent !== null && !parent.ok) return null;
    // Written before `icon` and `kind` existed: fall back to the defaults.
    const rawIcon = optionalString(raw.icon);
    const icon = rawIcon === null ? null : IconEmoji.fromString(rawIcon);
    return {
      id: id.value,
      title: PageTitle.of(raw.title),
      parentId: parent === null ? null : parent.value,
      order: FractionalOrder.fromString(raw.order),
      icon: icon !== null && icon.ok ? icon.value : null,
      kind: raw.kind === "database" ? "database" : "document",
    };
  },
} as const;

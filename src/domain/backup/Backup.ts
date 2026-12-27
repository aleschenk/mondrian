import type { PageMeta } from "@/domain/page/PageMeta";
import { PageRecord } from "@/domain/page/PageRecord";
import { err, ok, type Result } from "@/domain/shared/Result";

const FORMAT = "mondrian-backup";
const VERSION = 1;

/** A page with its content document, encoded by the `DocProvider`. */
export type BackupPage = Readonly<{ meta: PageMeta; content: Uint8Array }>;

export type BackupError = Readonly<{
  kind: "NotABackup" | "NewerVersion" | "Damaged";
}>;

const toBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  // In chunks: spreading a whole page with images overflows the stack.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
};

const fromBase64 = (text: string): Uint8Array =>
  Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

const parsePage = (raw: unknown): BackupPage | null => {
  if (typeof raw !== "object" || raw === null) return null;
  const { meta: record, content } = raw as Record<string, unknown>;
  const meta = PageRecord.toMeta(record);
  if (meta === null || typeof content !== "string") return null;
  try {
    return { meta, content: fromBase64(content) };
  } catch {
    return null;
  }
};

/** The backup file: every page, as self-contained JSON. */
export const Backup = {
  serialize: (pages: ReadonlyArray<BackupPage>, exportedAt: Date): string =>
    JSON.stringify({
      format: FORMAT,
      version: VERSION,
      exportedAt: exportedAt.toISOString(),
      pages: pages.map(({ meta, content }) => ({
        meta: PageRecord.fromMeta(meta),
        content: toBase64(content),
      })),
    }),

  /** All or nothing: one unreadable page makes the whole file `Damaged`. */
  parse: (text: string): Result<ReadonlyArray<BackupPage>, BackupError> => {
    let file: Record<string, unknown> | null;
    try {
      file = JSON.parse(text) as Record<string, unknown> | null;
    } catch {
      return err({ kind: "NotABackup" });
    }
    if (file?.format !== FORMAT) return err({ kind: "NotABackup" });
    if (typeof file.version !== "number") return err({ kind: "Damaged" });
    if (file.version > VERSION) return err({ kind: "NewerVersion" });
    if (!Array.isArray(file.pages)) return err({ kind: "Damaged" });
    const pages: BackupPage[] = [];
    for (const raw of file.pages) {
      const page = parsePage(raw);
      if (page === null) return err({ kind: "Damaged" });
      pages.push(page);
    }
    return ok(pages);
  },
} as const;

import { nanoid } from "nanoid";
import type { Brand } from "@/domain/shared/Brand";
import { err, ok, type Result } from "@/domain/shared/Result";

/** Opaque, stable identifier for a page. */
export type PageId = Brand<string, "PageId">;

export type PageIdError = Readonly<{ kind: "Empty" }>;

export const PageId = {
  /** Mint a fresh, unique id. */
  generate: (): PageId => nanoid() as PageId,
  /** Rehydrate from persisted storage, rejecting empty strings. */
  fromString: (raw: string): Result<PageId, PageIdError> =>
    raw.trim().length > 0 ? ok(raw as PageId) : err({ kind: "Empty" }),
} as const;

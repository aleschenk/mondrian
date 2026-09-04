import type { Brand } from "@/domain/shared/Brand";
import { err, ok, type Result } from "@/domain/shared/Result";

/** A page's icon: a single emoji (e.g. "📄"). */
export type IconEmoji = Brand<string, "IconEmoji">;

export type IconEmojiError = Readonly<{ kind: "Empty" }>;

export const IconEmoji = {
  fromString: (raw: string): Result<IconEmoji, IconEmojiError> =>
    raw.trim().length > 0 ? ok(raw as IconEmoji) : err({ kind: "Empty" }),
} as const;

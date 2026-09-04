import { generateKeyBetween } from "fractional-indexing";
import type { Brand } from "@/domain/shared/Brand";

/**
 * Lexicographically sortable key used to order sibling pages. Fractional
 * indexing lets a page be inserted between two others (or concurrently
 * reordered) without renumbering the rest — a property we keep for the
 * future real-time collaboration.
 */
export type FractionalOrder = Brand<string, "FractionalOrder">;

export const FractionalOrder = {
  /**
   * A key strictly between `a` and `b`. Use `null` for an open end:
   * `between(last, null)` appends, `between(null, first)` prepends.
   */
  between: (
    a: FractionalOrder | null,
    b: FractionalOrder | null,
  ): FractionalOrder => generateKeyBetween(a, b) as FractionalOrder,
  fromString: (raw: string): FractionalOrder => raw as FractionalOrder,
} as const;

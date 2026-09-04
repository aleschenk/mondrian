import type { Brand } from "@/domain/shared/Brand";

/** A database property (column) name. */
export type PropertyName = Brand<string, "PropertyName">;

export const PropertyName = {
  of: (raw: string): PropertyName => raw as PropertyName,
  display: (name: PropertyName): string =>
    name.trim().length > 0 ? name : "Sin nombre",
} as const;

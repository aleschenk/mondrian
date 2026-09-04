import { nanoid } from "nanoid";
import type { Brand } from "@/domain/shared/Brand";

/** Identifier for a database property (column). */
export type PropertyId = Brand<string, "PropertyId">;
/** Identifier for a database row. */
export type RowId = Brand<string, "RowId">;
/** Identifier for an option of a select property. */
export type SelectOptionId = Brand<string, "SelectOptionId">;

export const PropertyId = {
  generate: (): PropertyId => nanoid() as PropertyId,
  of: (raw: string): PropertyId => raw as PropertyId,
} as const;

export const RowId = {
  generate: (): RowId => nanoid() as RowId,
  of: (raw: string): RowId => raw as RowId,
} as const;

export const SelectOptionId = {
  generate: (): SelectOptionId => nanoid() as SelectOptionId,
  of: (raw: string): SelectOptionId => raw as SelectOptionId,
} as const;

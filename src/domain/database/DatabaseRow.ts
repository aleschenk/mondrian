import type { PropertyId, RowId } from "@/domain/database/ids";
import type { PropertyType } from "@/domain/database/PropertyType";
import { emptyValue, type PropertyValue } from "@/domain/database/PropertyValue";

/** A database row: a primary `title` plus a value per property. */
export type DatabaseRow = Readonly<{
  id: RowId;
  title: string;
  values: ReadonlyMap<PropertyId, PropertyValue>;
}>;

/** The value of a cell, falling back to the empty value when unset. */
export const valueFor = (
  row: DatabaseRow,
  propertyId: PropertyId,
  type: PropertyType,
): PropertyValue => row.values.get(propertyId) ?? emptyValue(type);

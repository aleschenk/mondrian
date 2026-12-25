import type { DatabaseRow } from "@/domain/database/DatabaseRow";
import type { PropertyDef } from "@/domain/database/PropertyDef";
import type { PropertyName } from "@/domain/database/PropertyName";
import type { PropertyType } from "@/domain/database/PropertyType";
import type { PropertyValue } from "@/domain/database/PropertyValue";
import type { SelectColor } from "@/domain/database/SelectOption";
import type { ViewSettings } from "@/domain/database/views";
import type {
  PropertyId,
  RowId,
  SelectOptionId,
} from "@/domain/database/ids";

export type DatabaseSnapshot = Readonly<{
  schema: ReadonlyArray<PropertyDef>;
  rows: ReadonlyArray<DatabaseRow>;
  view: ViewSettings;
}>;

/**
 * Port for one database's schema and rows. The local implementation is backed
 * by the page's Yjs document (so it inherits local persistence and is
 * collaboration-ready); a future Go-backed implementation can replace it.
 */
export interface DatabaseStore {
  getSnapshot(): DatabaseSnapshot;
  subscribe(listener: () => void): () => void;

  addProperty(type: PropertyType): PropertyId;
  renameProperty(id: PropertyId, name: PropertyName): void;
  deleteProperty(id: PropertyId): void;
  addSelectOption(
    propertyId: PropertyId,
    name: string,
    color: SelectColor,
  ): SelectOptionId | null;

  /** Append a row, optionally with some values already set. */
  addRow(values?: ReadonlyMap<PropertyId, PropertyValue>): RowId;
  deleteRow(id: RowId): void;
  setTitle(rowId: RowId, title: string): void;
  setValue(rowId: RowId, propertyId: PropertyId, value: PropertyValue): void;

  /** Change how the database is displayed; omitted settings are kept. */
  setView(settings: Partial<ViewSettings>): void;

  destroy(): void;
}

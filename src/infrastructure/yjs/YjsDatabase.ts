import * as Y from "yjs";
import type { DatabaseRow } from "@/domain/database/DatabaseRow";
import type { PropertyDef } from "@/domain/database/PropertyDef";
import { PropertyName } from "@/domain/database/PropertyName";
import type { PropertyType } from "@/domain/database/PropertyType";
import type { PropertyValue } from "@/domain/database/PropertyValue";
import { asColor, type SelectOption } from "@/domain/database/SelectOption";
import {
  VIEW_TYPES,
  type ViewSettings,
  type ViewType,
} from "@/domain/database/views";
import { PropertyId, RowId, SelectOptionId } from "@/domain/database/ids";
import type {
  DatabaseSnapshot,
  DatabaseStore,
} from "@/domain/ports/DatabaseStore";

type SelectOptionDTO = Readonly<{ id: string; name: string; color: string }>;
type PropertyDefDTO = Readonly<{
  id: string;
  name: string;
  type: PropertyType;
  options?: ReadonlyArray<SelectOptionDTO>;
}>;

const VALUE_PREFIX = "v:";

const toSelectOption = (dto: SelectOptionDTO): SelectOption => ({
  id: SelectOptionId.of(dto.id),
  name: dto.name,
  color: asColor(dto.color),
});

const toPropertyDef = (dto: PropertyDefDTO): PropertyDef => {
  const base = { id: PropertyId.of(dto.id), name: PropertyName.of(dto.name) };
  switch (dto.type) {
    case "select":
      return {
        ...base,
        type: "select",
        options: (dto.options ?? []).map(toSelectOption),
      };
    case "number":
      return { ...base, type: "number" };
    case "date":
      return { ...base, type: "date" };
    case "checkbox":
      return { ...base, type: "checkbox" };
    case "text":
      return { ...base, type: "text" };
  }
};

const readRow = (rowMap: Y.Map<unknown>): DatabaseRow => {
  const values = new Map<PropertyId, PropertyValue>();
  rowMap.forEach((value, key) => {
    if (key.startsWith(VALUE_PREFIX)) {
      values.set(
        PropertyId.of(key.slice(VALUE_PREFIX.length)),
        value as PropertyValue,
      );
    }
  });
  return {
    id: RowId.of((rowMap.get("id") as string | undefined) ?? ""),
    title: (rowMap.get("title") as string | undefined) ?? "",
    values,
  };
};

const readView = (meta: Y.Map<unknown>): ViewSettings => {
  const type = VIEW_TYPES.find((t: ViewType) => t === meta.get("view:type"));
  const property = (key: string): PropertyId | null => {
    const id = meta.get(key);
    return typeof id === "string" ? PropertyId.of(id) : null;
  };
  return {
    type: type ?? "table",
    boardBy: property("view:boardBy"),
    calendarBy: property("view:calendarBy"),
  };
};

/** Read the database stored in a page's document, without modifying it. */
export const readDatabase = (ydoc: Y.Doc): DatabaseSnapshot => ({
  schema: ydoc
    .getArray<PropertyDefDTO>("db:schema")
    .toArray()
    .map(toPropertyDef),
  rows: ydoc.getArray<Y.Map<unknown>>("db:rows").map(readRow),
  view: readView(ydoc.getMap("db:meta")),
});

const newRow = (
  values: ReadonlyMap<PropertyId, PropertyValue> = new Map(),
): Y.Map<unknown> => {
  const row = new Y.Map();
  row.set("id", RowId.generate());
  row.set("title", "");
  values.forEach((value, id) => row.set(VALUE_PREFIX + id, value));
  return row;
};

/** Fill a fresh database, once: a Select column and a couple of empty rows. */
export const seedDatabase = (ydoc: Y.Doc): void => {
  const meta = ydoc.getMap("db:meta");
  if (meta.get("initialized") === true) return;
  ydoc.transact(() => {
    meta.set("initialized", true);
    ydoc.getArray<PropertyDefDTO>("db:schema").push([
      {
        id: PropertyId.generate(),
        name: "Estado",
        type: "select",
        options: [
          { id: SelectOptionId.generate(), name: "Pendiente", color: "gray" },
          { id: SelectOptionId.generate(), name: "En curso", color: "blue" },
          { id: SelectOptionId.generate(), name: "Hecho", color: "green" },
        ],
      },
    ]);
    ydoc.getArray<Y.Map<unknown>>("db:rows").push([newRow(), newRow()]);
  });
};

/** A DatabaseStore backed by the page's Yjs document (one database per page). */
export const createYjsDatabase = (ydoc: Y.Doc): DatabaseStore => {
  const meta = ydoc.getMap("db:meta");
  const schemaArr = ydoc.getArray<PropertyDefDTO>("db:schema");
  const rowsArr = ydoc.getArray<Y.Map<unknown>>("db:rows");
  const listeners = new Set<() => void>();

  seedDatabase(ydoc);

  let snapshot = readDatabase(ydoc);
  const emit = (): void => {
    for (const listener of listeners) listener();
  };
  const onUpdate = (): void => {
    snapshot = readDatabase(ydoc);
    emit();
  };

  ydoc.on("update", onUpdate);

  const findRow = (id: RowId): Y.Map<unknown> | undefined => {
    for (const row of rowsArr) {
      if (row.get("id") === id) return row;
    }
    return undefined;
  };

  const replaceProperty = (
    id: PropertyId,
    update: (dto: PropertyDefDTO) => PropertyDefDTO,
  ): void => {
    const current = schemaArr.toArray();
    const index = current.findIndex((dto) => dto.id === id);
    if (index === -1) return;
    ydoc.transact(() => {
      schemaArr.delete(index, 1);
      schemaArr.insert(index, [update(current[index])]);
    });
  };

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    addProperty: (type: PropertyType) => {
      const id = PropertyId.generate();
      const dto: PropertyDefDTO =
        type === "select"
          ? { id, name: "Nueva columna", type, options: [] }
          : { id, name: "Nueva columna", type };
      schemaArr.push([dto]);
      return id;
    },
    renameProperty: (id, name) => {
      replaceProperty(id, (dto) => ({ ...dto, name }));
    },
    deleteProperty: (id) => {
      const current = schemaArr.toArray();
      const index = current.findIndex((dto) => dto.id === id);
      ydoc.transact(() => {
        if (index !== -1) schemaArr.delete(index, 1);
        for (const row of rowsArr) row.delete(VALUE_PREFIX + id);
      });
    },
    addSelectOption: (propertyId, name, color) => {
      const dto = schemaArr.toArray().find((d) => d.id === propertyId);
      if (dto === undefined || dto.type !== "select") return null;
      const optionId = SelectOptionId.generate();
      replaceProperty(propertyId, (d) => ({
        ...d,
        options: [...(d.options ?? []), { id: optionId, name, color }],
      }));
      return optionId;
    },

    addRow: (values) => {
      const row = newRow(values);
      rowsArr.push([row]);
      return row.get("id") as RowId;
    },
    deleteRow: (id) => {
      let index = -1;
      rowsArr.forEach((row, i) => {
        if (row.get("id") === id) index = i;
      });
      if (index !== -1) rowsArr.delete(index, 1);
    },
    setTitle: (rowId, title) => {
      findRow(rowId)?.set("title", title);
    },
    setValue: (rowId, propertyId, value) => {
      findRow(rowId)?.set(VALUE_PREFIX + propertyId, value);
    },

    setView: (settings) => {
      ydoc.transact(() => {
        for (const [key, value] of Object.entries(settings)) {
          meta.set(`view:${key}`, value);
        }
      });
    },

    destroy: () => {
      ydoc.off("update", onUpdate);
      listeners.clear();
    },
  };
};

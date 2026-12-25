// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { PropertyName } from "@/domain/database/PropertyName";
import type { PropertyValue } from "@/domain/database/PropertyValue";
import { PropertyId, RowId } from "@/domain/database/ids";
import { PageId } from "@/domain/page/PageId";
import type { DatabaseStore } from "@/domain/ports/DatabaseStore";
import { resetIndexedDb } from "./testing";
import { createYjsDatabase } from "./YjsDatabase";
import { createYjsDocProvider } from "./YjsDocProvider";

type Handle = Readonly<{ store: DatabaseStore; close: () => void }>;

const docs = createYjsDocProvider();
const opened: Handle[] = [];

const openDatabase = async (pageId: PageId): Promise<Handle> => {
  const session = docs.open(pageId);
  await session.whenSynced;
  const store = createYjsDatabase(session.ydoc);
  const handle = {
    store,
    close: () => {
      store.destroy();
      session.destroy();
    },
  };
  opened.push(handle);
  return handle;
};

beforeEach(resetIndexedDb);
afterEach(() => {
  for (const handle of opened.splice(0)) handle.close();
});

describe("YjsDatabase persistence", () => {
  it("seeds a new database once, not on every open", async () => {
    const pageId = PageId.generate();
    const first = await openDatabase(pageId);
    const seeded = first.store.getSnapshot();
    expect(seeded.schema.map((p) => p.name)).toEqual(["Estado"]);
    expect(seeded.rows).toHaveLength(2);
    first.close();

    const { store } = await openDatabase(pageId);
    expect(store.getSnapshot()).toEqual(seeded);
  });

  it("does not reseed a database the user emptied", async () => {
    const pageId = PageId.generate();
    const { store, close } = await openDatabase(pageId);
    const { schema, rows } = store.getSnapshot();
    for (const row of rows) store.deleteRow(row.id);
    for (const property of schema) store.deleteProperty(property.id);
    close();

    const reopened = await openDatabase(pageId);
    expect(reopened.store.getSnapshot()).toMatchObject({ schema: [], rows: [] });
  });

  it("restores titles and values of every property type", async () => {
    const pageId = PageId.generate();
    const { store, close } = await openDatabase(pageId);
    const select = store.addProperty("select");
    const optionId = store.addSelectOption(select, "Alta", "red");
    const values = new Map<PropertyId, PropertyValue>([
      [store.addProperty("text"), { type: "text", text: "ñandú" }],
      [store.addProperty("number"), { type: "number", number: 0 }],
      [store.addProperty("date"), { type: "date", date: "2026-12-24" }],
      [store.addProperty("checkbox"), { type: "checkbox", checked: true }],
      [select, { type: "select", optionId }],
    ]);
    const rowId = store.addRow();
    store.setTitle(rowId, "Fila");
    for (const [id, value] of values) store.setValue(rowId, id, value);
    const before = store.getSnapshot();
    close();

    const after = (await openDatabase(pageId)).store.getSnapshot();
    expect(after).toEqual(before);
    expect(after.rows.find((row) => row.id === rowId)).toEqual({
      id: rowId,
      title: "Fila",
      values,
    });
    expect(after.schema.find((p) => p.id === select)).toMatchObject({
      options: [{ id: optionId, name: "Alta", color: "red" }],
    });
  });
});

describe("YjsDatabase views", () => {
  it("shows a table by default and remembers the chosen view", async () => {
    const pageId = PageId.generate();
    const { store, close } = await openDatabase(pageId);
    expect(store.getSnapshot().view).toEqual({
      type: "table",
      boardBy: null,
      calendarBy: null,
    });
    const [status] = store.getSnapshot().schema;
    store.setView({ boardBy: status.id });
    store.setView({ type: "board" });
    close();

    const reopened = await openDatabase(pageId);
    expect(reopened.store.getSnapshot().view).toEqual({
      type: "board",
      boardBy: status.id,
      calendarBy: null,
    });
  });
});

describe("YjsDatabase operations", () => {
  const createStore = (): DatabaseStore => createYjsDatabase(new Y.Doc());

  it("renames a column keeping its position, options and values", () => {
    const store = createStore();
    const [status] = store.getSnapshot().schema;
    store.addProperty("text");
    const [row] = store.getSnapshot().rows;
    const value: PropertyValue = { type: "select", optionId: null };
    store.setValue(row.id, status.id, value);

    store.renameProperty(status.id, PropertyName.of("Etapa"));

    const { schema, rows } = store.getSnapshot();
    expect(schema).toHaveLength(2);
    expect(schema[0]).toEqual({ ...status, name: "Etapa" });
    expect(rows[0].values.get(status.id)).toEqual(value);
  });

  it("deletes a column's values and leaves the other columns' alone", () => {
    const store = createStore();
    const [deleted, kept] = [store.addProperty("text"), store.addProperty("text")];
    const rowId = store.addRow();
    store.setValue(rowId, deleted, { type: "text", text: "borrar" });
    store.setValue(rowId, kept, { type: "text", text: "conservar" });

    store.deleteProperty(deleted);

    const { schema, rows } = store.getSnapshot();
    expect(schema.map((p) => p.id)).not.toContain(deleted);
    expect(rows.find((row) => row.id === rowId)?.values).toEqual(
      new Map([[kept, { type: "text", text: "conservar" }]]),
    );
  });

  it("adds a row with its initial values in a single change", () => {
    const store = createStore();
    const due = store.addProperty("date");
    const listener = vi.fn();
    store.subscribe(listener);
    const values = new Map<PropertyId, PropertyValue>([
      [due, { type: "date", date: "2026-12-24" }],
    ]);

    const rowId = store.addRow(values);

    expect(listener).toHaveBeenCalledTimes(1);
    const row = store.getSnapshot().rows.find((r) => r.id === rowId);
    expect(row?.values).toEqual(values);
  });

  it("deletes only the given row", () => {
    const store = createStore();
    const [first, second] = store.getSnapshot().rows;
    store.deleteRow(first.id);
    expect(store.getSnapshot().rows).toEqual([second]);
  });

  it("ignores unknown rows and properties", () => {
    const store = createStore();
    const before = store.getSnapshot();
    const [rowId, propertyId] = [RowId.generate(), PropertyId.generate()];

    store.deleteRow(rowId);
    store.setTitle(rowId, "x");
    store.setValue(rowId, propertyId, { type: "text", text: "x" });
    store.renameProperty(propertyId, PropertyName.of("x"));
    store.deleteProperty(propertyId);

    expect(store.addSelectOption(propertyId, "x", "gray")).toBeNull();
    expect(store.getSnapshot()).toEqual(before);
  });

  it("notifies subscribers until they unsubscribe", () => {
    const store = createStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.addRow();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.addRow();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

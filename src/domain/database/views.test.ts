import { describe, expect, it } from "vitest";
import type { DatabaseRow } from "@/domain/database/DatabaseRow";
import type { PropertyDef } from "@/domain/database/PropertyDef";
import { PropertyName } from "@/domain/database/PropertyName";
import type { PropertyValue } from "@/domain/database/PropertyValue";
import { PropertyId, RowId, SelectOptionId } from "@/domain/database/ids";
import {
  addMonths,
  boardColumns,
  monthWeeks,
  pickProperty,
  rowsByDate,
  type PropertyOf,
} from "@/domain/database/views";

const status: PropertyOf<"select"> = {
  id: PropertyId.of("status"),
  name: PropertyName.of("Estado"),
  type: "select",
  options: [
    { id: SelectOptionId.of("todo"), name: "Pendiente", color: "gray" },
    { id: SelectOptionId.of("done"), name: "Hecho", color: "green" },
  ],
};
const due = PropertyId.of("due");

const row = (
  id: string,
  ...values: ReadonlyArray<[PropertyId, PropertyValue]>
): DatabaseRow => ({ id: RowId.of(id), title: id, values: new Map(values) });

const select = (id: string | null): PropertyValue => ({
  type: "select",
  optionId: id === null ? null : SelectOptionId.of(id),
});

describe("boardColumns", () => {
  it("shows every row exactly once, unknown options included", () => {
    const columns = boardColumns(
      [
        row("a", [status.id, select("done")]),
        row("b"),
        row("c", [status.id, select("removed")]),
        row("d", [status.id, select(null)]),
        row("e", [status.id, select("done")]),
      ],
      status,
    );
    expect(
      columns.map((c) => [c.option?.name ?? null, c.rows.map((r) => r.id)]),
    ).toEqual([
      [null, ["b", "c", "d"]],
      ["Pendiente", []],
      ["Hecho", ["a", "e"]],
    ]);
  });
});

describe("pickProperty", () => {
  const other = { ...status, id: PropertyId.of("other") };
  const schema: PropertyDef[] = [
    { id: due, name: PropertyName.of("Fecha"), type: "date" },
    status,
    other,
  ];

  it("honours the preference, falling back to the first of the type", () => {
    expect(pickProperty(schema, "select", other.id)).toBe(other);
    expect(pickProperty(schema, "select", null)).toBe(status);
    expect(pickProperty(schema, "select", due)).toBe(status);
    expect(pickProperty(schema, "number", null)).toBeNull();
  });
});

describe("calendar", () => {
  it("covers the month in whole weeks starting on Monday", () => {
    const weeks = monthWeeks({ year: 2026, month: 11 });
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe("2026-11-30");
    expect(weeks[0][1]).toBe("2026-12-01");
    expect(weeks[4][6]).toBe("2027-01-03");
  });

  it("handles leap days, and months of four and six weeks", () => {
    expect(monthWeeks({ year: 2028, month: 1 }).flat()).toContain("2028-02-29");
    expect(monthWeeks({ year: 2027, month: 1 })).toHaveLength(4);
    expect(monthWeeks({ year: 2026, month: 7 })).toHaveLength(6);
  });

  it("moves across years", () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });

  it("groups rows by date, keeping the undated ones", () => {
    const grouped = rowsByDate(
      [row("a", [due, { type: "date", date: "2026-12-24" }]), row("b")],
      due,
    );
    expect(grouped.get("2026-12-24")?.map((r) => r.id)).toEqual(["a"]);
    expect(grouped.get(null)?.map((r) => r.id)).toEqual(["b"]);
  });
});

import type { DatabaseRow } from "@/domain/database/DatabaseRow";
import type { PropertyDef } from "@/domain/database/PropertyDef";
import type { PropertyType } from "@/domain/database/PropertyType";
import type { SelectOption } from "@/domain/database/SelectOption";
import type { PropertyId } from "@/domain/database/ids";

/** The ways a database can be displayed. */
export type ViewType = "table" | "board" | "calendar";

export const VIEW_TYPES: ReadonlyArray<ViewType> = ["table", "board", "calendar"];

/** How a database is displayed. A `null` property means "the first suitable one". */
export type ViewSettings = Readonly<{
  type: ViewType;
  boardBy: PropertyId | null;
  calendarBy: PropertyId | null;
}>;

export type PropertyOf<T extends PropertyType> = Extract<PropertyDef, { type: T }>;

export const propertiesOf = <T extends PropertyType>(
  schema: ReadonlyArray<PropertyDef>,
  type: T,
): ReadonlyArray<PropertyOf<T>> =>
  schema.filter((property): property is PropertyOf<T> => property.type === type);

/** The preferred property if it still exists with that type, else the first one. */
export const pickProperty = <T extends PropertyType>(
  schema: ReadonlyArray<PropertyDef>,
  type: T,
  preferred: PropertyId | null,
): PropertyOf<T> | null => {
  const candidates = propertiesOf(schema, type);
  return candidates.find((p) => p.id === preferred) ?? candidates[0] ?? null;
};

/** A board column; `option: null` gathers the rows without a valid selection. */
export type BoardColumn = Readonly<{
  option: SelectOption | null;
  rows: ReadonlyArray<DatabaseRow>;
}>;

/** One column per option, preceded by the rows without one. Every row appears once. */
export const boardColumns = (
  rows: ReadonlyArray<DatabaseRow>,
  property: PropertyOf<"select">,
): ReadonlyArray<BoardColumn> => {
  const optionOf = (row: DatabaseRow): SelectOption | null => {
    const value = row.values.get(property.id);
    if (value?.type !== "select") return null;
    return property.options.find((o) => o.id === value.optionId) ?? null;
  };
  return [null, ...property.options].map((option) => ({
    option,
    rows: rows.filter((row) => optionOf(row) === option),
  }));
};

/** A calendar day as `YYYY-MM-DD`, the format date cells are stored in. */
export type IsoDate = string;

export type Month = Readonly<{ year: number; /** 0–11 */ month: number }>;

export const monthOf = (date: Date): Month => ({
  year: date.getFullYear(),
  month: date.getMonth(),
});

export const addMonths = ({ year, month }: Month, delta: number): Month => {
  const total = year * 12 + month + delta;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
};

export const toIsoDate = (year: number, month: number, day: number): IsoDate =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

/** Whole weeks (Monday first) covering the month, padded with adjacent days. */
export const monthWeeks = ({
  year,
  month,
}: Month): ReadonlyArray<ReadonlyArray<IsoDate>> => {
  const leading = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const weekCount = Math.ceil((leading + daysInMonth) / 7);
  return Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: 7 }, (_, day) =>
      toIsoDate(year, month, week * 7 + day - leading + 1),
    ),
  );
};

/** Rows by date; those without one are under `null`. */
export const rowsByDate = (
  rows: ReadonlyArray<DatabaseRow>,
  propertyId: PropertyId,
): ReadonlyMap<IsoDate | null, ReadonlyArray<DatabaseRow>> => {
  const byDate = new Map<IsoDate | null, DatabaseRow[]>();
  for (const row of rows) {
    const value = row.values.get(propertyId);
    const date = value?.type === "date" ? value.date : null;
    const sameDay = byDate.get(date) ?? [];
    sameDay.push(row);
    byDate.set(date, sameDay);
  }
  return byDate;
};

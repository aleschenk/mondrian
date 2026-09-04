import type { SelectOptionId } from "@/domain/database/ids";

/** Palette for select options (mapped to concrete styles in the UI layer). */
export type SelectColor =
  | "gray"
  | "blue"
  | "green"
  | "yellow"
  | "red"
  | "purple"
  | "pink";

export const SELECT_COLORS: ReadonlyArray<SelectColor> = [
  "gray",
  "blue",
  "green",
  "yellow",
  "red",
  "purple",
  "pink",
];

export type SelectOption = Readonly<{
  id: SelectOptionId;
  name: string;
  color: SelectColor;
}>;

const isColor = (raw: string): raw is SelectColor =>
  (SELECT_COLORS as ReadonlyArray<string>).includes(raw);

export const asColor = (raw: string): SelectColor => (isColor(raw) ? raw : "gray");

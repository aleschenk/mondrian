import type { PropertyType } from "@/domain/database/PropertyType";
import type { SelectOptionId } from "@/domain/database/ids";

/** A cell value, discriminated by `type` to match its column. */
export type PropertyValue =
  | Readonly<{ type: "text"; text: string }>
  | Readonly<{ type: "number"; number: number | null }>
  | Readonly<{ type: "date"; date: string | null }>
  | Readonly<{ type: "checkbox"; checked: boolean }>
  | Readonly<{ type: "select"; optionId: SelectOptionId | null }>;

/** The neutral/empty value for a freshly-created cell of the given type. */
export const emptyValue = (type: PropertyType): PropertyValue => {
  switch (type) {
    case "text":
      return { type: "text", text: "" };
    case "number":
      return { type: "number", number: null };
    case "date":
      return { type: "date", date: null };
    case "checkbox":
      return { type: "checkbox", checked: false };
    case "select":
      return { type: "select", optionId: null };
  }
};

export const isEmptyValue = (value: PropertyValue): boolean => {
  switch (value.type) {
    case "text":
      return value.text.trim().length === 0;
    case "number":
      return value.number === null;
    case "date":
      return value.date === null;
    case "checkbox":
      return !value.checked;
    case "select":
      return value.optionId === null;
  }
};

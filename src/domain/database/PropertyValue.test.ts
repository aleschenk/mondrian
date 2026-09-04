import { describe, expect, it } from "vitest";
import type { PropertyType } from "@/domain/database/PropertyType";
import { emptyValue, isEmptyValue } from "@/domain/database/PropertyValue";

const ALL_TYPES: ReadonlyArray<PropertyType> = [
  "text",
  "number",
  "select",
  "date",
  "checkbox",
];

describe("emptyValue", () => {
  it("returns the neutral value per type", () => {
    expect(emptyValue("text")).toEqual({ type: "text", text: "" });
    expect(emptyValue("number")).toEqual({ type: "number", number: null });
    expect(emptyValue("date")).toEqual({ type: "date", date: null });
    expect(emptyValue("checkbox")).toEqual({ type: "checkbox", checked: false });
    expect(emptyValue("select")).toEqual({ type: "select", optionId: null });
  });

  it("reports every empty value as empty", () => {
    for (const type of ALL_TYPES) {
      expect(isEmptyValue(emptyValue(type))).toBe(true);
    }
  });

  it("reports filled values as non-empty", () => {
    expect(isEmptyValue({ type: "text", text: "hi" })).toBe(false);
    expect(isEmptyValue({ type: "number", number: 0 })).toBe(false);
    expect(isEmptyValue({ type: "checkbox", checked: true })).toBe(false);
  });
});

/** The kinds of value a database column can hold. */
export type PropertyType = "text" | "number" | "select" | "date" | "checkbox";

export const PROPERTY_TYPES: ReadonlyArray<PropertyType> = [
  "text",
  "number",
  "select",
  "date",
  "checkbox",
];

export const propertyTypeLabel = (type: PropertyType): string => {
  switch (type) {
    case "text":
      return "Texto";
    case "number":
      return "Número";
    case "select":
      return "Selección";
    case "date":
      return "Fecha";
    case "checkbox":
      return "Casilla";
  }
};

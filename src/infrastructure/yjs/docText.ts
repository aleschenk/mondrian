import * as Y from "yjs";
import type { PropertyDef } from "@/domain/database/PropertyDef";
import type { PropertyValue } from "@/domain/database/PropertyValue";
import { readDatabase } from "@/infrastructure/yjs/YjsDatabase";

/** Text of each leaf block, in document order. */
const blockTexts = (node: Y.XmlFragment): ReadonlyArray<string> => {
  let inline = "";
  const nested: string[] = [];
  for (const child of node.toArray()) {
    if (child instanceof Y.XmlText) {
      for (const { insert } of child.toDelta() as ReadonlyArray<{
        insert: unknown;
      }>) {
        if (typeof insert === "string") inline += insert;
      }
    } else if (child instanceof Y.XmlFragment) {
      nested.push(...blockTexts(child));
    }
  }
  return inline === "" ? nested : [inline, ...nested];
};

const valueText = (property: PropertyDef, value?: PropertyValue): string => {
  switch (value?.type) {
    case "text":
      return value.text;
    case "number":
      return value.number === null ? "" : String(value.number);
    case "date":
      return value.date ?? "";
    case "select":
      return property.type === "select"
        ? (property.options.find((o) => o.id === value.optionId)?.name ?? "")
        : "";
    default:
      return "";
  }
};

/** A page's content as plain text: its blocks, or one line per database row. */
export const docText = (ydoc: Y.Doc, fragment: Y.XmlFragment): string => {
  const { schema, rows } = readDatabase(ydoc);
  const rowTexts = rows.map((row) =>
    [row.title, ...schema.map((p) => valueText(p, row.values.get(p.id)))]
      .filter((text) => text !== "")
      .join(" "),
  );
  return [...blockTexts(fragment), ...rowTexts].join("\n");
};

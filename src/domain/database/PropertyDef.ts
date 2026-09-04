import type { PropertyId } from "@/domain/database/ids";
import type { PropertyName } from "@/domain/database/PropertyName";
import type { SelectOption } from "@/domain/database/SelectOption";

type Base = Readonly<{ id: PropertyId; name: PropertyName }>;

/** A column definition, discriminated by `type`. Select columns carry options. */
export type PropertyDef =
  | (Base & Readonly<{ type: "text" }>)
  | (Base & Readonly<{ type: "number" }>)
  | (Base & Readonly<{ type: "date" }>)
  | (Base & Readonly<{ type: "checkbox" }>)
  | (Base & Readonly<{ type: "select"; options: ReadonlyArray<SelectOption> }>);

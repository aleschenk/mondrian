import type { PropertyDef } from "@/domain/database/PropertyDef";
import { PropertyName } from "@/domain/database/PropertyName";
import type { PropertyId } from "@/domain/database/ids";

type Props = Readonly<{
  label: string;
  properties: ReadonlyArray<PropertyDef>;
  selected: PropertyId;
  onChange: (id: PropertyId) => void;
}>;

/** Choose which column a view is based on; hidden when there is no choice. */
export const PropertyPicker = ({
  label,
  properties,
  selected,
  onChange,
}: Props) =>
  properties.length < 2 ? null : (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      {label}
      <select
        value={selected}
        onChange={(event) => onChange(event.target.value as PropertyId)}
        className="rounded-md border border-border bg-background px-2 py-1 text-foreground"
      >
        {properties.map((property) => (
          <option key={property.id} value={property.id}>
            {PropertyName.display(property.name)}
          </option>
        ))}
      </select>
    </label>
  );

import { useState } from "react";
import {
  Calendar,
  Hash,
  List,
  Plus,
  SquareCheck,
  Trash2,
  Type,
} from "lucide-react";
import type { PropertyDef } from "@/domain/database/PropertyDef";
import { PropertyName } from "@/domain/database/PropertyName";
import {
  PROPERTY_TYPES,
  propertyTypeLabel,
  type PropertyType,
} from "@/domain/database/PropertyType";
import type { DatabaseStore } from "@/domain/ports/DatabaseStore";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PropertyCell } from "@/features/database/PropertyCell";
import { useDatabaseSnapshot } from "@/features/database/useDatabase";

const TypeIcon = ({ type }: { type: PropertyType }) => {
  const className = "h-3.5 w-3.5 text-muted-foreground";
  switch (type) {
    case "text":
      return <Type className={className} />;
    case "number":
      return <Hash className={className} />;
    case "select":
      return <List className={className} />;
    case "date":
      return <Calendar className={className} />;
    case "checkbox":
      return <SquareCheck className={className} />;
  }
};

const ColumnHeader = ({
  property,
  store,
}: {
  property: PropertyDef;
  store: DatabaseStore;
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const commit = (): void => {
    store.renameProperty(property.id, PropertyName.of(draft));
    setEditing(false);
  };

  return (
    <th className="border-b border-l border-border p-0 text-left font-normal">
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            if (event.key === "Escape") setEditing(false);
          }}
          className="w-full bg-background px-2 py-1.5 text-sm outline-none"
        />
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-1.5 px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent">
            <TypeIcon type={property.type} />
            <span className="truncate">{PropertyName.display(property.name)}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem
              onSelect={() => {
                setDraft(property.name);
                setEditing(true);
              }}
            >
              Renombrar
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-danger"
              onSelect={() => store.deleteProperty(property.id)}
            >
              Eliminar columna
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </th>
  );
};

const AddColumn = ({ store }: { store: DatabaseStore }) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      className="flex items-center px-2 py-1.5 text-muted-foreground hover:bg-accent"
      aria-label="Agregar columna"
    >
      <Plus className="h-4 w-4" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      {PROPERTY_TYPES.map((type) => (
        <DropdownMenuItem key={type} onSelect={() => store.addProperty(type)}>
          <TypeIcon type={type} />
          {propertyTypeLabel(type)}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);

export const TableView = ({ store }: { store: DatabaseStore }) => {
  const { schema, rows } = useDatabaseSnapshot(store);

  return (
    <div className="px-[54px]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-t border-border">
              <th className="w-64 border-b border-border px-2 py-1.5 text-left text-sm font-normal text-muted-foreground">
                Nombre
              </th>
              {schema.map((property) => (
                <ColumnHeader key={property.id} property={property} store={store} />
              ))}
              <th className="border-b border-border">
                <AddColumn store={store} />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="group border-b border-border">
                <td className="px-1">
                  <div className="flex items-center">
                    <input
                      value={row.title}
                      onChange={(event) => store.setTitle(row.id, event.target.value)}
                      placeholder="Sin título"
                      className="w-full bg-transparent px-1 py-1.5 text-sm outline-none placeholder:text-muted-foreground/40"
                    />
                    <button
                      type="button"
                      onClick={() => store.deleteRow(row.id)}
                      aria-label="Eliminar fila"
                      className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-accent group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
                {schema.map((property) => (
                  <td key={property.id} className="border-l border-border align-top">
                    <PropertyCell row={row} property={property} store={store} />
                  </td>
                ))}
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={() => store.addRow()}
        className="mt-1 flex items-center gap-1.5 rounded px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent"
      >
        <Plus className="h-4 w-4" />
        Nueva fila
      </button>
    </div>
  );
};

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { DatabaseRow } from "@/domain/database/DatabaseRow";
import type { PropertyDef } from "@/domain/database/PropertyDef";
import { PropertyName } from "@/domain/database/PropertyName";
import type { DatabaseStore } from "@/domain/ports/DatabaseStore";
import { PropertyCell } from "@/features/database/PropertyCell";
import { PropertyTypeIcon } from "@/features/database/PropertyTypeIcon";

type Props = Readonly<{
  /** The row being edited; `null` keeps the dialog closed. */
  row: DatabaseRow | null;
  schema: ReadonlyArray<PropertyDef>;
  store: DatabaseStore;
  onClose: () => void;
}>;

/** Edit every property of a row, for the views that only show its title. */
export const RowDialog = ({ row, schema, store, onClose }: Props) => (
  <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
    {row !== null && (
      <DialogContent>
        <DialogTitle className="sr-only">Editar fila</DialogTitle>
        <input
          autoFocus
          value={row.title}
          onChange={(event) => store.setTitle(row.id, event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onClose();
          }}
          aria-label="Nombre"
          placeholder="Sin título"
          className="mb-4 w-full bg-transparent text-2xl font-semibold outline-none placeholder:text-muted-foreground/40"
        />
        <div className="space-y-1">
          {schema.map((property) => (
            <div key={property.id} className="flex items-start gap-2">
              <span className="flex w-36 shrink-0 items-center gap-1.5 py-2 text-sm text-muted-foreground">
                <PropertyTypeIcon type={property.type} />
                <span className="truncate">
                  {PropertyName.display(property.name)}
                </span>
              </span>
              <div className="min-w-0 flex-1 rounded-md hover:bg-accent">
                <PropertyCell row={row} property={property} store={store} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-between">
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              store.deleteRow(row.id);
              onClose();
            }}
          >
            <Trash2 className="h-4 w-4" />
            Eliminar
          </Button>
          <Button size="sm" onClick={onClose}>
            Listo
          </Button>
        </div>
      </DialogContent>
    )}
  </Dialog>
);

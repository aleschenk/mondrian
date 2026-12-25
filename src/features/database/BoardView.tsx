import { useState } from "react";
import { Plus } from "lucide-react";
import { SELECT_COLORS } from "@/domain/database/SelectOption";
import type { RowId, SelectOptionId } from "@/domain/database/ids";
import {
  boardColumns,
  pickProperty,
  propertiesOf,
  type PropertyOf,
} from "@/domain/database/views";
import type { DatabaseStore } from "@/domain/ports/DatabaseStore";
import { MissingProperty } from "@/features/database/MissingProperty";
import { PropertyPicker } from "@/features/database/PropertyPicker";
import { RowDialog } from "@/features/database/RowDialog";
import { DropZone, RowCard, RowDndContext } from "@/features/database/RowDnd";
import { selectColorClass } from "@/features/database/selectColors";
import { useDatabaseSnapshot } from "@/features/database/useDatabase";
import { cn } from "@/lib/utils";

/** Drop zone id of the column for rows without an option. */
const NO_OPTION = "none";

const AddGroup = ({
  property,
  store,
}: Readonly<{ property: PropertyOf<"select">; store: DatabaseStore }>) => {
  const [draft, setDraft] = useState("");
  return (
    <form
      className="w-52 shrink-0"
      onSubmit={(event) => {
        event.preventDefault();
        const name = draft.trim();
        if (name === "" || property.options.some((o) => o.name === name)) return;
        store.addSelectOption(
          property.id,
          name,
          SELECT_COLORS[property.options.length % SELECT_COLORS.length],
        );
        setDraft("");
      }}
    >
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-label="Nuevo grupo"
        placeholder="+ Nuevo grupo"
        className="w-full rounded-md bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted-foreground hover:bg-accent focus:bg-accent"
      />
    </form>
  );
};

/** Rows as cards, in one column per option of a select property. */
export const BoardView = ({ store }: { store: DatabaseStore }) => {
  const { schema, rows, view } = useDatabaseSnapshot(store);
  const [openRowId, setOpenRowId] = useState<RowId | null>(null);
  const property = pickProperty(schema, "select", view.boardBy);

  if (property === null) {
    return (
      <MissingProperty
        store={store}
        type="select"
        columnName="Estado"
        message="El tablero agrupa las filas por una columna de tipo Selección, y esta base no tiene ninguna."
      />
    );
  }

  const move = (rowId: RowId, zoneId: string): void => {
    const optionId = zoneId === NO_OPTION ? null : (zoneId as SelectOptionId);
    store.setValue(rowId, property.id, { type: "select", optionId });
  };
  const add = (optionId: SelectOptionId | null): void => {
    setOpenRowId(
      store.addRow(new Map([[property.id, { type: "select", optionId }]])),
    );
  };

  return (
    <div className="px-[54px]">
      <PropertyPicker
        label="Agrupar por"
        properties={propertiesOf(schema, "select")}
        selected={property.id}
        onChange={(boardBy) => store.setView({ boardBy })}
      />
      <RowDndContext rows={rows} onDrop={move}>
        <div className="flex items-start gap-3 overflow-x-auto py-3">
          {boardColumns(rows, property).map(({ option, rows: cards }) => (
            <DropZone
              key={option?.id ?? NO_OPTION}
              id={option?.id ?? NO_OPTION}
              className="w-60 shrink-0 rounded-lg bg-muted p-2"
            >
              <div className="mb-2 flex items-center gap-2 px-1">
                <span
                  className={cn(
                    "truncate rounded px-1.5 py-0.5 text-xs",
                    option !== null
                      ? selectColorClass[option.color]
                      : "text-muted-foreground",
                  )}
                >
                  {option?.name ?? "Sin asignar"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {cards.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {cards.map((row) => (
                  <RowCard
                    key={row.id}
                    row={row}
                    onOpen={setOpenRowId}
                    className="px-2.5 py-2"
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => add(option?.id ?? null)}
                aria-label={`Nueva fila en ${option?.name ?? "Sin asignar"}`}
                className="mt-1.5 flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent"
              >
                <Plus className="h-4 w-4" />
                Nueva
              </button>
            </DropZone>
          ))}
          <AddGroup property={property} store={store} />
        </div>
      </RowDndContext>
      <RowDialog
        row={rows.find((row) => row.id === openRowId) ?? null}
        schema={schema}
        store={store}
        onClose={() => setOpenRowId(null)}
      />
    </div>
  );
};

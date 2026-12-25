import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RowId } from "@/domain/database/ids";
import {
  addMonths,
  monthOf,
  monthWeeks,
  pickProperty,
  propertiesOf,
  rowsByDate,
  toIsoDate,
  type IsoDate,
} from "@/domain/database/views";
import type { DatabaseStore } from "@/domain/ports/DatabaseStore";
import { MissingProperty } from "@/features/database/MissingProperty";
import { PropertyPicker } from "@/features/database/PropertyPicker";
import { RowDialog } from "@/features/database/RowDialog";
import { DropZone, RowCard, RowDndContext } from "@/features/database/RowDnd";
import { useDatabaseSnapshot } from "@/features/database/useDatabase";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
/** Drop zone id of the tray for rows without a date. */
const NO_DATE = "none";

const monthLabel = new Intl.DateTimeFormat("es", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Rows placed on a month grid by a date property. */
export const CalendarView = ({ store }: { store: DatabaseStore }) => {
  const { schema, rows, view } = useDatabaseSnapshot(store);
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const [openRowId, setOpenRowId] = useState<RowId | null>(null);
  const property = pickProperty(schema, "date", view.calendarBy);

  if (property === null) {
    return (
      <MissingProperty
        store={store}
        type="date"
        columnName="Fecha"
        message="El calendario ubica las filas por una columna de tipo Fecha, y esta base no tiene ninguna."
      />
    );
  }

  const now = new Date();
  const today = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  const byDate = rowsByDate(rows, property.id);
  const undated = byDate.get(null) ?? [];
  const monthPrefix = toIsoDate(month.year, month.month, 1).slice(0, 8);

  const move = (rowId: RowId, zoneId: string): void => {
    const date = zoneId === NO_DATE ? null : zoneId;
    store.setValue(rowId, property.id, { type: "date", date });
  };
  const add = (date: IsoDate): void => {
    setOpenRowId(store.addRow(new Map([[property.id, { type: "date", date }]])));
  };

  return (
    <div className="px-[54px]">
      <div className="flex flex-wrap items-center gap-1 py-2">
        <h2 className="mr-auto text-sm font-medium first-letter:uppercase">
          {monthLabel.format(Date.UTC(month.year, month.month, 1))}
        </h2>
        <PropertyPicker
          label="Ubicar por"
          properties={propertiesOf(schema, "date")}
          selected={property.id}
          onChange={(calendarBy) => store.setView({ calendarBy })}
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Mes anterior"
          onClick={() => setMonth(addMonths(month, -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMonth(monthOf(new Date()))}
        >
          Hoy
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Mes siguiente"
          onClick={() => setMonth(addMonths(month, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <RowDndContext rows={rows} onDrop={move}>
        <DropZone id={NO_DATE} className="mb-3 rounded-lg bg-muted p-2">
          <p className="mb-1.5 px-1 text-xs text-muted-foreground">
            Sin fecha ({undated.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {undated.map((row) => (
              <RowCard
                key={row.id}
                row={row}
                onOpen={setOpenRowId}
                className="w-auto max-w-60 px-2 py-1"
              />
            ))}
          </div>
        </DropZone>
        <div className="grid grid-cols-7 border-l border-t border-border">
          {WEEKDAYS.map((weekday) => (
            <div
              key={weekday}
              className="border-b border-r border-border px-2 py-1 text-xs text-muted-foreground"
            >
              {weekday}
            </div>
          ))}
          {monthWeeks(month)
            .flat()
            .map((date) => (
              <DropZone
                key={date}
                id={date}
                className="group min-h-28 min-w-0 border-b border-r border-border p-1"
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    aria-current={date === today ? "date" : undefined}
                    className={cn(
                      "flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs",
                      !date.startsWith(monthPrefix) && "text-muted-foreground/50",
                      date === today && "bg-foreground text-background",
                    )}
                  >
                    {Number(date.slice(8))}
                  </span>
                  <button
                    type="button"
                    onClick={() => add(date)}
                    aria-label={`Nueva fila el ${date}`}
                    className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-accent focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {(byDate.get(date) ?? []).map((row) => (
                    <RowCard
                      key={row.id}
                      row={row}
                      onOpen={setOpenRowId}
                      className="px-1.5 py-0.5 text-xs"
                    />
                  ))}
                </div>
              </DropZone>
            ))}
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

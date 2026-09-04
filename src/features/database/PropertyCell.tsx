import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { DatabaseRow } from "@/domain/database/DatabaseRow";
import { valueFor } from "@/domain/database/DatabaseRow";
import type { PropertyDef } from "@/domain/database/PropertyDef";
import { SELECT_COLORS } from "@/domain/database/SelectOption";
import type { SelectOptionId } from "@/domain/database/ids";
import type { DatabaseStore } from "@/domain/ports/DatabaseStore";
import { selectColorClass } from "@/features/database/selectColors";
import { cn } from "@/lib/utils";

const cellInput =
  "w-full bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground/40";

type Props = Readonly<{
  row: DatabaseRow;
  property: PropertyDef;
  store: DatabaseStore;
}>;

export const PropertyCell = ({ row, property, store }: Props) => {
  const value = valueFor(row, property.id, property.type);

  switch (property.type) {
    case "text":
      return (
        <input
          value={value.type === "text" ? value.text : ""}
          onChange={(event) =>
            store.setValue(row.id, property.id, {
              type: "text",
              text: event.target.value,
            })
          }
          className={cellInput}
        />
      );
    case "number":
      return (
        <input
          type="number"
          value={
            value.type === "number" && value.number !== null ? value.number : ""
          }
          onChange={(event) => {
            const raw = event.target.value;
            const parsed = raw === "" ? null : Number(raw);
            store.setValue(row.id, property.id, {
              type: "number",
              number: parsed === null || Number.isNaN(parsed) ? null : parsed,
            });
          }}
          className={cellInput}
        />
      );
    case "checkbox":
      return (
        <div className="flex items-center px-2 py-1.5">
          <input
            type="checkbox"
            checked={value.type === "checkbox" ? value.checked : false}
            onChange={(event) =>
              store.setValue(row.id, property.id, {
                type: "checkbox",
                checked: event.target.checked,
              })
            }
            className="h-4 w-4 accent-foreground"
          />
        </div>
      );
    case "date":
      return (
        <input
          type="date"
          value={value.type === "date" && value.date !== null ? value.date : ""}
          onChange={(event) =>
            store.setValue(row.id, property.id, {
              type: "date",
              date: event.target.value || null,
            })
          }
          className={cellInput}
        />
      );
    case "select":
      return (
        <SelectCell
          row={row}
          property={property}
          store={store}
          selectedId={value.type === "select" ? value.optionId : null}
        />
      );
  }
};

const SelectCell = ({
  row,
  property,
  store,
  selectedId,
}: Readonly<{
  row: DatabaseRow;
  property: Extract<PropertyDef, { type: "select" }>;
  store: DatabaseStore;
  selectedId: SelectOptionId | null;
}>) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const selected = property.options.find((o) => o.id === selectedId) ?? null;

  const choose = (optionId: SelectOptionId | null): void => {
    store.setValue(row.id, property.id, { type: "select", optionId });
    setOpen(false);
  };
  const create = (): void => {
    const name = draft.trim();
    if (name === "") return;
    const color = SELECT_COLORS[property.options.length % SELECT_COLORS.length];
    const id = store.addSelectOption(property.id, name, color);
    if (id !== null) {
      store.setValue(row.id, property.id, { type: "select", optionId: id });
    }
    setDraft("");
    setOpen(false);
  };

  const query = draft.trim().toLowerCase();
  const matches = property.options.filter((o) =>
    o.name.toLowerCase().includes(query),
  );
  const canCreate =
    draft.trim() !== "" &&
    !property.options.some((o) => o.name === draft.trim());

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="flex min-h-[2.25rem] w-full items-center px-2 py-1 text-left">
        {selected !== null ? (
          <span
            className={cn(
              "rounded px-1.5 py-0.5 text-xs",
              selectColorClass[selected.color],
            )}
          >
            {selected.name}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground/40">Vacío</span>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-56 p-1">
        <input
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && canCreate) create();
          }}
          placeholder="Buscar o crear…"
          className="mb-1 w-full rounded border border-border bg-background px-2 py-1 text-sm outline-none"
        />
        <div className="max-h-52 overflow-y-auto">
          {selectedId !== null && (
            <button
              type="button"
              onClick={() => choose(null)}
              className="w-full rounded px-1.5 py-1 text-left text-xs text-muted-foreground hover:bg-accent"
            >
              Quitar selección
            </button>
          )}
          {matches.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => choose(option.id)}
              className="flex w-full rounded px-1.5 py-1 hover:bg-accent"
            >
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-xs",
                  selectColorClass[option.color],
                )}
              >
                {option.name}
              </span>
            </button>
          ))}
          {canCreate && (
            <button
              type="button"
              onClick={create}
              className="w-full rounded px-1.5 py-1 text-left text-sm hover:bg-accent"
            >
              Crear «{draft.trim()}»
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

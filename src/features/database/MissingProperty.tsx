import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DatabaseStore } from "@/domain/ports/DatabaseStore";
import { PropertyName } from "@/domain/database/PropertyName";

type Props = Readonly<{
  store: DatabaseStore;
  type: "select" | "date";
  message: string;
  /** Name given to the column when created from here. */
  columnName: string;
}>;

/** Shown when a view needs a kind of column the database doesn't have. */
export const MissingProperty = ({ store, type, message, columnName }: Props) => (
  <div className="flex flex-col items-start gap-3 px-[54px] py-6 text-sm text-muted-foreground">
    {message}
    <Button
      size="sm"
      onClick={() =>
        store.renameProperty(store.addProperty(type), PropertyName.of(columnName))
      }
    >
      <Plus className="h-4 w-4" />
      Agregar columna «{columnName}»
    </Button>
  </div>
);

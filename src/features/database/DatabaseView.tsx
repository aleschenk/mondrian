import { CalendarDays, Columns3, Table2, type LucideIcon } from "lucide-react";
import type * as Y from "yjs";
import { VIEW_TYPES, type ViewType } from "@/domain/database/views";
import type { DatabaseStore } from "@/domain/ports/DatabaseStore";
import { BoardView } from "@/features/database/BoardView";
import { CalendarView } from "@/features/database/CalendarView";
import { TableView } from "@/features/database/TableView";
import {
  useDatabaseSnapshot,
  useDatabaseStore,
} from "@/features/database/useDatabase";
import { cn } from "@/lib/utils";

const views: Record<
  ViewType,
  Readonly<{
    label: string;
    Icon: LucideIcon;
    View: (props: { store: DatabaseStore }) => React.ReactNode;
  }>
> = {
  table: { label: "Tabla", Icon: Table2, View: TableView },
  board: { label: "Tablero", Icon: Columns3, View: BoardView },
  calendar: { label: "Calendario", Icon: CalendarDays, View: CalendarView },
};

const DatabaseViews = ({ store }: { store: DatabaseStore }) => {
  const { type: current } = useDatabaseSnapshot(store).view;
  const { View } = views[current];
  return (
    <>
      <div className="mb-2 flex gap-1 px-[54px]" role="group" aria-label="Vista">
        {VIEW_TYPES.map((type) => {
          const { label, Icon } = views[type];
          return (
            <button
              key={type}
              type="button"
              aria-pressed={type === current}
              onClick={() => store.setView({ type })}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-accent",
                type === current && "bg-accent text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>
      <View store={store} />
    </>
  );
};

/** Renders a database page's content in its current view. */
export const DatabaseView = ({ ydoc }: { ydoc: Y.Doc }) => {
  const store = useDatabaseStore(ydoc);
  if (store === null) {
    return (
      <p className="px-[54px] pt-4 text-sm text-muted-foreground">
        Cargando base de datos…
      </p>
    );
  }
  return <DatabaseViews store={store} />;
};

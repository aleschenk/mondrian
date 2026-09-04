import type * as Y from "yjs";
import { TableView } from "@/features/database/TableView";
import { useDatabaseStore } from "@/features/database/useDatabase";

/** Renders a database page's content (currently a single Table view). */
export const DatabaseView = ({ ydoc }: { ydoc: Y.Doc }) => {
  const store = useDatabaseStore(ydoc);
  if (store === null) {
    return (
      <p className="px-[54px] pt-4 text-sm text-muted-foreground">
        Cargando base de datos…
      </p>
    );
  }
  return <TableView store={store} />;
};

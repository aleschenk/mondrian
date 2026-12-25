import { useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DatabaseRow } from "@/domain/database/DatabaseRow";
import type { RowId } from "@/domain/database/ids";
import { cn } from "@/lib/utils";

const cardClass =
  "w-full truncate rounded-md border border-border bg-background text-left text-sm shadow-sm";

const CardTitle = ({ row }: { row: DatabaseRow }) =>
  row.title.trim() !== "" ? (
    row.title
  ) : (
    <span className="text-muted-foreground">Sin título</span>
  );

/** Lets `RowCard`s be dragged onto `DropZone`s. */
export const RowDndContext = ({
  rows,
  onDrop,
  children,
}: Readonly<{
  rows: ReadonlyArray<DatabaseRow>;
  onDrop: (rowId: RowId, zoneId: string) => void;
  children: ReactNode;
}>) => {
  const [draggingId, setDraggingId] = useState<RowId | null>(null);
  const dragging = rows.find((row) => row.id === draggingId);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDraggingId(active.id as RowId)}
      onDragCancel={() => setDraggingId(null)}
      onDragEnd={({ active, over }) => {
        setDraggingId(null);
        if (over !== null) onDrop(active.id as RowId, String(over.id));
      }}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {dragging !== undefined && (
          <div className={cn(cardClass, "cursor-grabbing px-2 py-1 shadow-lg")}>
            <CardTitle row={dragging} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
};

export const DropZone = ({
  id,
  className,
  children,
}: Readonly<{ id: string; className?: string; children: ReactNode }>) => {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn(className, isOver && "bg-accent")}>
      {children}
    </div>
  );
};

/** A row shown by its title: click to open it, drag to move it. */
export const RowCard = ({
  row,
  onOpen,
  className,
}: Readonly<{
  row: DatabaseRow;
  onOpen: (id: RowId) => void;
  className?: string;
}>) => {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: row.id });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      onClick={() => onOpen(row.id)}
      className={cn(
        cardClass,
        "touch-none hover:bg-accent",
        isDragging && "opacity-40",
        className,
      )}
    >
      <CardTitle row={row} />
    </button>
  );
};

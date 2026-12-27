import { useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useParams } from "@tanstack/react-router";
import { Database, FileText, Moon, Plus, Search, Sun } from "lucide-react";
import type { PageId } from "@/domain/page/PageId";
import type { PageMeta } from "@/domain/page/PageMeta";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BackupMenu } from "@/features/backup/BackupMenu";
import { SyncIndicator } from "@/features/sync/SyncIndicator";
import { SortableTreeRow } from "@/features/pages-tree/SortableTreeRow";
import { flattenForest, getDropTarget } from "@/features/pages-tree/treeDnd";
import { useCollapseStore } from "@/features/pages-tree/useCollapseStore";
import { usePageActions } from "@/features/pages-tree/usePageActions";
import { usePageForest, usePages } from "@/features/pages-tree/usePages";
import { useUiStore } from "@/store/uiStore";

const INDENT = 16;
const rowButton =
  "mx-2 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-sidebar-foreground hover:bg-accent";

export const Sidebar = () => {
  const forest = usePageForest();
  const pages = usePages();
  const collapsed = useCollapseStore((state) => state.collapsed);
  const { createPage, movePage } = usePageActions();
  const setCommandPaletteOpen = useUiStore(
    (state) => state.setCommandPaletteOpen,
  );
  const theme = useUiStore((state) => state.theme);
  const toggleTheme = useUiStore((state) => state.toggleTheme);

  const params = useParams({ strict: false });
  const activePageId = (params.pageId ?? null) as PageId | null;

  const [draggingId, setDraggingId] = useState<PageId | null>(null);
  const [overId, setOverId] = useState<PageId | null>(null);
  const [offsetLeft, setOffsetLeft] = useState(0);

  const metaById = useMemo(() => {
    const map = new Map<PageId, PageMeta>();
    for (const meta of pages) map.set(meta.id, meta);
    return map;
  }, [pages]);

  // While dragging, collapse the active subtree so a page can't drop inside itself.
  const flattened = useMemo(() => {
    const collapsedForView =
      draggingId === null ? collapsed : new Set([...collapsed, draggingId]);
    return flattenForest(forest, collapsedForView);
  }, [forest, collapsed, draggingId]);

  const sortableIds = useMemo(() => flattened.map((f) => f.id), [flattened]);

  const projected =
    draggingId !== null && overId !== null
      ? getDropTarget(flattened, draggingId, overId, offsetLeft, INDENT)
      : null;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  const reset = (): void => {
    setDraggingId(null);
    setOverId(null);
    setOffsetLeft(0);
  };

  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    if (over !== null && draggingId !== null) {
      const target = getDropTarget(
        flattened,
        active.id as PageId,
        over.id as PageId,
        offsetLeft,
        INDENT,
      );
      if (target !== null) {
        movePage(active.id as PageId, target.parentId, target.order);
      }
    }
    reset();
  };

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-border bg-sidebar">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm font-semibold">Mondrian</span>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Cambiar tema"
          className="flex h-7 w-7 items-center justify-center rounded-md text-sidebar-foreground hover:bg-accent"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>

      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className={rowButton}
      >
        <Search className="h-4 w-4" />
        Buscar…
        <kbd className="ml-auto text-xs text-muted-foreground">⌘K</kbd>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger className={`${rowButton} mb-1`}>
          <Plus className="h-4 w-4" />
          Nuevo…
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => createPage(null, "document")}>
            <FileText className="h-4 w-4" />
            Página
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => createPage(null, "database")}>
            <Database className="h-4 w-4" />
            Base de datos
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <nav className="flex-1 overflow-y-auto px-2 py-1">
        {flattened.length === 0 ? (
          <p className="px-2 py-4 text-xs text-muted-foreground">
            Sin páginas todavía.
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            onDragStart={({ active }: DragStartEvent) => {
              setDraggingId(active.id as PageId);
              setOverId(active.id as PageId);
            }}
            onDragMove={({ delta }: DragMoveEvent) => setOffsetLeft(delta.x)}
            onDragOver={({ over }: DragOverEvent) =>
              setOverId((over?.id as PageId | undefined) ?? null)
            }
            onDragEnd={onDragEnd}
            onDragCancel={reset}
          >
            <SortableContext
              items={sortableIds}
              strategy={verticalListSortingStrategy}
            >
              {flattened.map((flat) => {
                const meta = metaById.get(flat.id);
                if (meta === undefined) return null;
                const depth =
                  flat.id === draggingId && projected !== null
                    ? projected.depth
                    : flat.depth;
                return (
                  <SortableTreeRow
                    key={flat.id}
                    flat={flat}
                    meta={meta}
                    depth={depth}
                    indent={INDENT}
                    active={activePageId === flat.id}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        )}
      </nav>

      <footer className="flex items-center justify-between gap-2 border-t border-border px-4 py-2">
        <SyncIndicator />
        <BackupMenu />
      </footer>
    </aside>
  );
};

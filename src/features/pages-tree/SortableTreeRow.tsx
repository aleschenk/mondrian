import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import type { PageMeta } from "@/domain/page/PageMeta";
import { PageTitle } from "@/domain/page/PageTitle";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageGlyph } from "@/features/pages-tree/PageIcon";
import type { FlatPage } from "@/features/pages-tree/treeDnd";
import { useCollapseStore } from "@/features/pages-tree/useCollapseStore";
import { usePageActions } from "@/features/pages-tree/usePageActions";
import { cn } from "@/lib/utils";

const iconButton =
  "flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-border";

type Props = Readonly<{
  flat: FlatPage;
  meta: PageMeta;
  /** Resolved depth (projected while this row is being dragged). */
  depth: number;
  indent: number;
  active: boolean;
}>;

export const SortableTreeRow = ({ flat, meta, depth, indent, active }: Props) => {
  const navigate = useNavigate();
  const { createPage, renamePage, deletePage } = usePageActions();
  const toggleCollapsed = useCollapseStore((state) => state.toggle);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: flat.id });

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const startRename = (): void => {
    setDraft(meta.title);
    setEditing(true);
  };
  const commitRename = (): void => {
    renamePage(meta.id, PageTitle.of(draft));
    setEditing(false);
  };

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: transition ?? undefined,
        paddingLeft: `${depth * indent + 4}px`,
      }}
      className={cn(
        "group flex items-center gap-0.5 rounded-md pr-1 text-sm text-sidebar-foreground hover:bg-accent",
        active && "bg-accent text-foreground",
        isDragging && "opacity-50",
      )}
    >
      <button
        type="button"
        onClick={() => flat.hasChildren && toggleCollapsed(meta.id)}
        className={cn(iconButton, !flat.hasChildren && "invisible")}
        aria-label={flat.collapsed ? "Expandir" : "Colapsar"}
      >
        <ChevronRight
          className={cn(
            "h-3.5 w-3.5 transition-transform",
            !flat.collapsed && "rotate-90",
          )}
        />
      </button>

      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitRename}
          onKeyDown={(event) => {
            if (event.key === "Enter") commitRename();
            if (event.key === "Escape") setEditing(false);
          }}
          className="my-0.5 w-full rounded border border-ring bg-background px-1 py-0.5 text-sm outline-none"
        />
      ) : (
        <div
          {...attributes}
          {...listeners}
          onClick={() =>
            void navigate({ to: "/page/$pageId", params: { pageId: meta.id } })
          }
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1.5"
        >
          <PageGlyph icon={meta.icon} size="sm" />
          <span className="truncate">{PageTitle.display(meta.title)}</span>
        </div>
      )}

      {!editing && (
        <div className="flex shrink-0 items-center opacity-0 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => createPage(meta.id)}
            className={iconButton}
            aria-label="Agregar subpágina"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger className={iconButton} aria-label="Acciones">
              <MoreHorizontal className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onSelect={startRename}>
                <Pencil className="h-4 w-4" />
                Renombrar
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-danger"
                onSelect={() => setConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogTitle className="text-lg font-medium">
            Eliminar página
          </AlertDialogTitle>
          <AlertDialogDescription className="mt-1 text-sm text-muted-foreground">
            Se eliminará «{PageTitle.display(meta.title)}»
            {flat.hasChildren ? " y todas sus subpáginas" : ""}. Esta acción no
            se puede deshacer.
          </AlertDialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void deletePage(meta.id)}>
              Eliminar
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

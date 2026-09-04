import { useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { useNavigate } from "@tanstack/react-router";
import { Database, Plus } from "lucide-react";
import type { PageId } from "@/domain/page/PageId";
import { PageTitle } from "@/domain/page/PageTitle";
import { usePageActions } from "@/features/pages-tree/usePageActions";
import { usePages } from "@/features/pages-tree/usePages";
import { useUiStore } from "@/store/uiStore";

/** Quick switcher / creator opened with Cmd/Ctrl+K. */
export const CommandPalette = () => {
  const open = useUiStore((state) => state.commandPaletteOpen);
  const setOpen = useUiStore((state) => state.setCommandPaletteOpen);
  const pages = usePages();
  const { createPage } = usePageActions();
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!open);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  const goTo = (pageId: PageId): void => {
    setOpen(false);
    void navigate({ to: "/page/$pageId", params: { pageId } });
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[18%] z-50 w-full max-w-lg -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-background shadow-2xl">
          <Dialog.Title className="sr-only">Buscar páginas</Dialog.Title>
          <Command label="Buscar páginas" className="flex flex-col">
            <Command.Input
              autoFocus
              placeholder="Buscar o crear página…"
              className="border-b border-border bg-transparent px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
            />
            <Command.List className="max-h-80 overflow-y-auto p-2">
              <Command.Empty className="px-2 py-6 text-center text-sm text-muted-foreground">
                Sin resultados.
              </Command.Empty>
              <Command.Group
                heading="Páginas"
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {pages.map((page) => (
                  <Command.Item
                    key={page.id}
                    value={`${PageTitle.display(page.title)} ${page.id}`}
                    onSelect={() => goTo(page.id)}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm aria-selected:bg-accent"
                  >
                    {PageTitle.display(page.title)}
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Item
                value="crear nueva página new page"
                onSelect={() => {
                  setOpen(false);
                  createPage(null);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-muted-foreground aria-selected:bg-accent"
              >
                <Plus className="h-4 w-4" />
                Crear nueva página
              </Command.Item>
              <Command.Item
                value="crear base de datos new database tabla"
                onSelect={() => {
                  setOpen(false);
                  createPage(null, "database");
                }}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-muted-foreground aria-selected:bg-accent"
              >
                <Database className="h-4 w-4" />
                Crear base de datos
              </Command.Item>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

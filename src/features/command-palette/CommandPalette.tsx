import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { useNavigate } from "@tanstack/react-router";
import { Database, Plus } from "lucide-react";
import type { PageId } from "@/domain/page/PageId";
import { PageTitle } from "@/domain/page/PageTitle";
import { searchPages } from "@/domain/search/searchPages";
import { usePageContents } from "@/features/command-palette/usePageContents";
import { usePageActions } from "@/features/pages-tree/usePageActions";
import { usePages } from "@/features/pages-tree/usePages";
import { useUiStore } from "@/store/uiStore";

const MAX_RESULTS = 50;
const NO_CONTENTS: ReadonlyMap<PageId, string> = new Map();

/** Quick switcher / creator opened with Cmd/Ctrl+K. */
export const CommandPalette = () => {
  const open = useUiStore((state) => state.commandPaletteOpen);
  const setOpen = useUiStore((state) => state.setCommandPaletteOpen);
  const pages = usePages();
  const { createPage } = usePageActions();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const contents = usePageContents(pages, open);
  const results = useMemo(
    () => searchPages(pages, contents ?? NO_CONTENTS, query).slice(0, MAX_RESULTS),
    [pages, contents, query],
  );

  // Without results yet, offer nothing: a "create" action would be preselected
  // and Enter would add an unwanted page just before the match shows up.
  const searching = contents === null && results.length === 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuery("");
        setOpen(!open);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  const onOpenChange = (next: boolean): void => {
    setQuery("");
    setOpen(next);
  };

  const goTo = (pageId: PageId): void => {
    onOpenChange(false);
    void navigate({ to: "/page/$pageId", params: { pageId } });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[18%] z-50 w-full max-w-lg -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-background shadow-2xl">
          <Dialog.Title className="sr-only">Buscar páginas</Dialog.Title>
          <Command
            label="Buscar páginas"
            shouldFilter={false}
            className="flex flex-col"
          >
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Buscar en títulos y contenido…"
              className="border-b border-border bg-transparent px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
            />
            <Command.List className="max-h-80 overflow-y-auto p-2">
              {results.length === 0 && (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                  {searching ? "Buscando…" : "Sin resultados."}
                </p>
              )}
              <Command.Group
                heading="Páginas"
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {results.map(({ page, snippet }) => (
                  <Command.Item
                    key={page.id}
                    value={page.id}
                    onSelect={() => goTo(page.id)}
                    className="cursor-pointer rounded-md px-2 py-2 text-sm aria-selected:bg-accent"
                  >
                    <p className="truncate">{PageTitle.display(page.title)}</p>
                    {snippet !== null && (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {snippet.before}
                        <mark className="bg-transparent font-semibold text-foreground">
                          {snippet.match}
                        </mark>
                        {snippet.after}
                      </p>
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
              {!searching && (
                <>
                  <Command.Item
                    value="crear nueva página new page"
                    onSelect={() => {
                      onOpenChange(false);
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
                      onOpenChange(false);
                      createPage(null, "database");
                    }}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-muted-foreground aria-selected:bg-accent"
                  >
                    <Database className="h-4 w-4" />
                    Crear base de datos
                  </Command.Item>
                </>
              )}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

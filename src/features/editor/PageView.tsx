import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useWorkspace } from "@/app/persistence/PersistenceContext";
import type { PageId } from "@/domain/page/PageId";
import { PageTitle } from "@/domain/page/PageTitle";
import { findMeta } from "@/domain/page/PageTree";
import { DatabaseView } from "@/features/database/DatabaseView";
import { BlockEditor } from "@/features/editor/BlockEditor";
import { useDocSession } from "@/features/editor/useDocSession";
import { IconPicker } from "@/features/pages-tree/PageIcon";
import { usePages, useWorkspaceReady } from "@/features/pages-tree/usePages";
import { useUiStore } from "@/store/uiStore";

type Props = Readonly<{ pageId: PageId }>;

export const PageView = ({ pageId }: Props) => {
  const pages = usePages();
  const ready = useWorkspaceReady();
  const workspace = useWorkspace();
  const navigate = useNavigate();
  const theme = useUiStore((state) => state.theme);
  const docSession = useDocSession(pageId);
  const page = findMeta(pages, pageId);

  // The page was deleted (or never existed): return to the welcome screen.
  useEffect(() => {
    if (ready && page === undefined) void navigate({ to: "/" });
  }, [ready, page, navigate]);

  if (page === undefined) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        {ready ? "Página no encontrada." : "Cargando…"}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl py-10">
      {/* Indent the header by 54px to match BlockNote's `.bn-editor`
          padding-inline, so the icon + title line up with the block content. */}
      <header className="px-[54px]">
        <div className="-ml-1 mb-1">
          <IconPicker
            icon={page.icon}
            size="lg"
            onChange={(icon) => workspace.setIcon(pageId, icon)}
          />
        </div>
        <input
          value={page.title}
          onChange={(event) =>
            workspace.rename(pageId, PageTitle.of(event.target.value))
          }
          placeholder="Sin título"
          className="w-full bg-transparent text-4xl font-bold outline-none placeholder:text-muted-foreground/40"
        />
      </header>
      {docSession === null ? (
        <p className="px-[54px] pt-4 text-sm text-muted-foreground">
          Cargando contenido…
        </p>
      ) : page.kind === "database" ? (
        <div className="pt-4">
          <DatabaseView key={pageId} ydoc={docSession.session.ydoc} />
        </div>
      ) : (
        <div className="pt-2">
          <BlockEditor key={pageId} session={docSession.session} theme={theme} />
        </div>
      )}
    </div>
  );
};

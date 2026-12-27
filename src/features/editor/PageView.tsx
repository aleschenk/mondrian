import { lazy, Suspense, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSyncStatus, useWorkspace } from "@/app/persistence/PersistenceContext";
import type { PageId } from "@/domain/page/PageId";
import { PageTitle } from "@/domain/page/PageTitle";
import { findMeta } from "@/domain/page/PageTree";
import { useDocSession } from "@/features/editor/useDocSession";
import { IconPicker } from "@/features/pages-tree/PageIcon";
import { usePages, useWorkspaceReady } from "@/features/pages-tree/usePages";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/store/uiStore";

// The editor is by far the heaviest dependency: load it only when needed.
const BlockEditor = lazy(async () => ({
  default: (await import("@/features/editor/BlockEditor")).BlockEditor,
}));
const DatabaseView = lazy(async () => ({
  default: (await import("@/features/database/DatabaseView")).DatabaseView,
}));

const Loading = () => (
  <p className="px-[54px] pt-4 text-sm text-muted-foreground">
    Cargando contenido…
  </p>
);

/** While the content isn't in this browser, it has to come from the server. */
const LoadingSession = () =>
  useSyncStatus() === "offline" ? (
    <p className="px-[54px] pt-4 text-sm text-muted-foreground">
      Esta página todavía no se descargó en este dispositivo. Va a aparecer
      cuando haya conexión con el servidor.
    </p>
  ) : (
    <Loading />
  );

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
    <div
      className={cn(
        "mx-auto w-full py-10",
        page.kind === "database" ? "max-w-6xl" : "max-w-3xl",
      )}
    >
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
        <LoadingSession />
      ) : (
        <Suspense fallback={<Loading />}>
          {page.kind === "database" ? (
            <div className="pt-4">
              <DatabaseView key={pageId} ydoc={docSession.session.ydoc} />
            </div>
          ) : (
            <div className="pt-2">
              <BlockEditor
                key={pageId}
                session={docSession.session}
                theme={theme}
              />
            </div>
          )}
        </Suspense>
      )}
    </div>
  );
};

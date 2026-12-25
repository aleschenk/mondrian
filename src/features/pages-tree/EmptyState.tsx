import { FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePageActions } from "@/features/pages-tree/usePageActions";
import { usePages, useWorkspaceReady } from "@/features/pages-tree/usePages";

export const EmptyState = () => {
  const { createPage } = usePageActions();
  const hasPages = usePages().length > 0;
  const ready = useWorkspaceReady();
  if (!ready) return null;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <FileText className="h-10 w-10 text-muted-foreground opacity-40" />
      <div className="space-y-1">
        <p className="text-lg font-medium">
          {hasPages ? "Elegí una página" : "Tu espacio Mondrian está vacío"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasPages
            ? "Abrí una desde la barra lateral, o creá otra."
            : "Creá tu primera página para empezar a escribir."}
        </p>
      </div>
      <Button onClick={() => createPage(null)}>
        <Plus className="h-4 w-4" />
        Nueva página
      </Button>
    </div>
  );
};

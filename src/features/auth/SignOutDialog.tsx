import { useState } from "react";
import { useSyncStatus } from "@/app/persistence/PersistenceContext";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export const SignOutDialog = ({
  open,
  onOpenChange,
  onSignOut,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignOut: () => Promise<void>;
}) => {
  const synced = useSyncStatus() === "synced";
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");

  const confirm = async (): Promise<void> => {
    setState("working");
    try {
      await onSignOut();
    } catch {
      setState("failed");
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setState("idle");
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogTitle className="text-lg font-semibold">
          ¿Cerrar sesión?
        </AlertDialogTitle>
        <AlertDialogDescription className="mt-2 text-sm text-muted-foreground">
          Se borra la copia de las páginas de este navegador. Las del servidor
          quedan, y vuelven al iniciar sesión.
        </AlertDialogDescription>
        {!synced && (
          <p className="mt-2 text-sm text-danger">
            Ahora no está todo sincronizado: los cambios que no llegaron al
            servidor se perderían.
          </p>
        )}
        {state === "failed" && (
          <p role="alert" className="mt-2 text-sm text-danger">
            No se pudo cerrar la sesión: no hay conexión con el servidor.
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button disabled={state === "working"} onClick={() => void confirm()}>
            Cerrar sesión
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
};

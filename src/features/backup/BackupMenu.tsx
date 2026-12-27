import { useRef, useState, type ChangeEvent } from "react";
import { Download, Ellipsis, LogIn, LogOut, Upload } from "lucide-react";
import { useAccount } from "@/app/AccountContext";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { BackupError } from "@/domain/backup/Backup";
import { SignOutDialog } from "@/features/auth/SignOutDialog";
import { useBackup, type ImportSummary } from "@/features/backup/useBackup";

type Message = Readonly<{ title: string; text: string }>;

const ERRORS: Readonly<Record<BackupError["kind"], string>> = {
  NotABackup: "El archivo no es un respaldo de Mondrian.",
  NewerVersion: "El respaldo es de una versión más nueva de Mondrian.",
  Damaged: "El respaldo está dañado.",
};

const summaryText = ({ added, existing }: ImportSummary): string => {
  const parts = [
    added === 1 ? "Se agregó 1 página." : `Se agregaron ${added} páginas.`,
  ];
  if (existing > 0) {
    parts.push(
      existing === 1
        ? "1 ya estaba: conserva sus cambios más nuevos."
        : `${existing} ya estaban: conservan sus cambios más nuevos.`,
    );
  }
  return parts.join(" ");
};

const download = (text: string): void => {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `mondrian-${new Date().toLocaleDateString("sv")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const BackupMenu = () => {
  const { exportAll, importAll } = useBackup();
  const account = useAccount();
  const [signingOut, setSigningOut] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const onExport = async (): Promise<void> => {
    try {
      download(await exportAll());
    } catch {
      setMessage({
        title: "No se pudo exportar",
        text: "Alguna página no se pudo leer, así que no se generó el archivo.",
      });
    }
  };

  const onFile = async ({
    target,
  }: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = target.files?.[0];
    if (file === undefined) return;
    const result = await importAll(await file.text());
    // So that choosing the same file again fires another change.
    target.value = "";
    setMessage(
      result.ok
        ? { title: "Respaldo importado", text: summaryText(result.value) }
        : {
            title: "No se importó nada",
            text: ERRORS[result.error.kind],
          },
    );
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Más opciones"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-sidebar-foreground hover:bg-accent"
        >
          <Ellipsis className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top">
          <DropdownMenuItem onSelect={() => void onExport()}>
            <Download className="h-4 w-4" />
            Exportar todo
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
            <Upload className="h-4 w-4" />
            Importar respaldo…
          </DropdownMenuItem>
          {account?.kind === "signed-in" && (
            <DropdownMenuItem
              title={account.email}
              onSelect={() => setSigningOut(true)}
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión…
            </DropdownMenuItem>
          )}
          {account?.kind === "signed-out" && (
            <DropdownMenuItem onSelect={account.signIn}>
              <LogIn className="h-4 w-4" />
              Iniciar sesión
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        aria-label="Archivo de respaldo"
        className="hidden"
        onChange={(event) => void onFile(event)}
      />
      {account?.kind === "signed-in" && (
        <SignOutDialog
          open={signingOut}
          onOpenChange={setSigningOut}
          onSignOut={account.signOut}
        />
      )}
      <Dialog
        open={message !== null}
        onOpenChange={(open) => {
          if (!open) setMessage(null);
        }}
      >
        <DialogContent aria-describedby="backup-message">
          <DialogTitle className="text-lg font-semibold">
            {message?.title}
          </DialogTitle>
          <p
            id="backup-message"
            className="mt-2 text-sm text-muted-foreground"
          >
            {message?.text}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
};

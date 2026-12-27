import { Cloud, CloudAlert, CloudOff, HardDrive, RefreshCw } from "lucide-react";
import { useSyncStatus } from "@/app/persistence/PersistenceContext";
import type { SyncStatus } from "@/domain/ports/SyncStatus";

const STATUS: Readonly<
  Record<SyncStatus, { icon: typeof Cloud; label: string; hint: string }>
> = {
  local: {
    icon: HardDrive,
    label: "Solo en este navegador",
    hint: "Las páginas no se copian a ningún servidor.",
  },
  offline: {
    icon: CloudOff,
    label: "Sin conexión",
    hint: "Podés seguir escribiendo: los cambios se guardan en este navegador y se sincronizan al volver la conexión.",
  },
  syncing: {
    icon: RefreshCw,
    label: "Sincronizando…",
    hint: "Intercambiando cambios con el servidor.",
  },
  incomplete: {
    icon: CloudAlert,
    label: "Sincronización incompleta",
    hint: "Alguna página no se pudo sincronizar. Se vuelve a intentar en unos minutos.",
  },
  synced: {
    icon: Cloud,
    label: "Sincronizado",
    hint: "Todas las páginas están en el servidor y en este navegador.",
  },
};

export const SyncIndicator = () => {
  const { icon: Icon, label, hint } = STATUS[useSyncStatus()];
  return (
    <span
      role="status"
      title={hint}
      className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </span>
  );
};

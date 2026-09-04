import { createContext, useContext, type ReactNode } from "react";
import type { DocProvider } from "@/domain/ports/DocProvider";
import type { WorkspaceStore } from "@/domain/ports/WorkspaceStore";

/** The persistence ports made available to the UI. Depends only on domain ports. */
export type PersistenceValue = Readonly<{
  workspace: WorkspaceStore;
  docs: DocProvider;
}>;

const PersistenceContext = createContext<PersistenceValue | null>(null);

export const PersistenceProvider = ({
  value,
  children,
}: {
  value: PersistenceValue;
  children: ReactNode;
}) => (
  <PersistenceContext.Provider value={value}>
    {children}
  </PersistenceContext.Provider>
);

const usePersistence = (): PersistenceValue => {
  const value = useContext(PersistenceContext);
  if (value === null) {
    throw new Error("usePersistence must be used within a PersistenceProvider");
  }
  return value;
};

export const useWorkspace = (): WorkspaceStore => usePersistence().workspace;
export const useDocProvider = (): DocProvider => usePersistence().docs;

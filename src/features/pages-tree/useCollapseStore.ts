import { create } from "zustand";

/**
 * Which pages are collapsed in the sidebar. Empty set = everything expanded.
 * Centralized (not per-row state) so the tree can be flattened for drag & drop.
 */
type CollapseState = Readonly<{
  collapsed: ReadonlySet<string>;
  toggle: (id: string) => void;
}>;

export const useCollapseStore = create<CollapseState>((set) => ({
  collapsed: new Set<string>(),
  toggle: (id) =>
    set((state) => {
      const next = new Set(state.collapsed);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { collapsed: next };
    }),
}));

import { create } from "zustand";

export type Theme = "light" | "dark";

type UiState = Readonly<{
  theme: Theme;
  commandPaletteOpen: boolean;
  toggleTheme: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
}>;

const THEME_KEY = "mondrian:theme";

const prefersDark = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

const initialTheme = (): Theme => {
  const stored =
    typeof localStorage !== "undefined" ? localStorage.getItem(THEME_KEY) : null;
  if (stored === "light" || stored === "dark") return stored;
  return prefersDark() ? "dark" : "light";
};

export const useUiStore = create<UiState>((set) => ({
  theme: initialTheme(),
  commandPaletteOpen: false,
  toggleTheme: () =>
    set((state) => {
      const theme: Theme = state.theme === "dark" ? "light" : "dark";
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(THEME_KEY, theme);
      }
      return { theme };
    }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
}));

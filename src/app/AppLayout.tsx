import { useEffect } from "react";
import { Outlet } from "@tanstack/react-router";
import { CommandPalette } from "@/features/command-palette/CommandPalette";
import { Sidebar } from "@/features/pages-tree/Sidebar";
import { useUiStore } from "@/store/uiStore";

export const AppLayout = () => {
  const theme = useUiStore((state) => state.theme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar />
      <main className="h-full flex-1 overflow-y-auto">
        <Outlet />
      </main>
      <CommandPalette />
    </div>
  );
};

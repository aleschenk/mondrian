import type { SelectColor } from "@/domain/database/SelectOption";

/** Tailwind chip classes per select-option color (light + dark). */
export const selectColorClass: Record<SelectColor, string> = {
  gray: "bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-100",
  blue: "bg-blue-200 text-blue-900 dark:bg-blue-900 dark:text-blue-100",
  green: "bg-green-200 text-green-900 dark:bg-green-900 dark:text-green-100",
  yellow: "bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
  red: "bg-red-200 text-red-900 dark:bg-red-900 dark:text-red-100",
  purple: "bg-purple-200 text-purple-900 dark:bg-purple-900 dark:text-purple-100",
  pink: "bg-pink-200 text-pink-900 dark:bg-pink-900 dark:text-pink-100",
};

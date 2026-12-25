import { lazy, Suspense, useState } from "react";
import { FileText } from "lucide-react";
import { IconEmoji } from "@/domain/page/IconEmoji";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const EmojiPanel = lazy(() => import("@/features/pages-tree/EmojiPanel"));

type GlyphSize = "sm" | "lg";

const glyphClasses: Record<GlyphSize, { emoji: string; icon: string }> = {
  sm: { emoji: "text-base leading-none", icon: "h-4 w-4 text-muted-foreground" },
  lg: { emoji: "text-5xl leading-none", icon: "h-10 w-10 text-muted-foreground" },
};

/** Renders a page's emoji icon, or a default document glyph when unset. */
export const PageGlyph = ({
  icon,
  size,
}: {
  icon: IconEmoji | null;
  size: GlyphSize;
}) =>
  icon !== null ? (
    <span className={cn(glyphClasses[size].emoji)} aria-hidden>
      {icon}
    </span>
  ) : (
    <FileText className={glyphClasses[size].icon} aria-hidden />
  );

/** A page glyph that opens an emoji picker to set or clear the page's icon. */
export const IconPicker = ({
  icon,
  size,
  onChange,
}: {
  icon: IconEmoji | null;
  size: GlyphSize;
  onChange: (icon: IconEmoji | null) => void;
}) => {
  const [open, setOpen] = useState(false);

  const pick = (emoji: string): void => {
    const result = IconEmoji.fromString(emoji);
    onChange(result.ok ? result.value : null);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="inline-flex items-center justify-center rounded-md p-1 hover:bg-accent"
        aria-label="Elegir icono"
      >
        <PageGlyph icon={icon} size={size} />
      </PopoverTrigger>
      <PopoverContent className="w-auto border-0 bg-transparent p-0 shadow-none">
        <Suspense fallback={null}>
          <EmojiPanel onPick={pick} />
        </Suspense>
        {icon !== null && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent"
          >
            Quitar icono
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
};

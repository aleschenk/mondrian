import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTitle = DialogPrimitive.Title;

export const DialogContent = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
    <DialogPrimitive.Content
      aria-describedby={undefined}
      className={cn(
        "fixed left-1/2 top-[12%] z-50 max-h-[76vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-y-auto rounded-xl border border-border bg-background p-5 text-foreground shadow-2xl outline-none",
        className,
      )}
      {...props}
    />
  </DialogPrimitive.Portal>
);

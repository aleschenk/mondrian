import { withCollaboration } from "@blocknote/core/yjs";
import { BlockNoteView } from "@blocknote/mantine";
import { useCreateBlockNote } from "@blocknote/react";
// Loaded with the editor, so after Tailwind: its unlayered rules win over preflight.
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import type { Theme } from "@/store/uiStore";
import type { DocSession } from "@/domain/ports/DocProvider";

/** How this device's cursor is labelled on the others. There are no users yet. */
const LOCAL_USER = { name: "Otro dispositivo", color: "#6d62ff" } as const;

/**
 * Images are inlined as data URLs, inside the Yjs document: they sync and are
 * backed up with the page, at the cost of a heavier document.
 */
const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("upload failed"));
    reader.readAsDataURL(file);
  });

type Props = Readonly<{ session: DocSession; theme: Theme }>;

/**
 * Mount one per page (keyed by page id). The editor is bound to the page's Yjs
 * fragment via BlockNote's collaboration mode; `session.provider` carries the
 * cursors of other devices.
 */
export const BlockEditor = ({ session, theme }: Props) => {
  const editor = useCreateBlockNote(
    withCollaboration({
      collaboration: {
        fragment: session.fragment,
        user: LOCAL_USER,
        provider: session.provider,
      },
      uploadFile: fileToDataUrl,
    }),
  );

  return <BlockNoteView editor={editor} theme={theme} />;
};

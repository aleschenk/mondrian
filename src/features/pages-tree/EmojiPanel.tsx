import EmojiPicker, { Theme } from "emoji-picker-react";
import { useUiStore } from "@/store/uiStore";

/** The emoji picker, in its own module so it's only downloaded when opened. */
const EmojiPanel = ({ onPick }: { onPick: (emoji: string) => void }) => {
  const theme = useUiStore((state) => state.theme);
  return (
    <EmojiPicker
      theme={theme === "dark" ? Theme.DARK : Theme.LIGHT}
      onEmojiClick={(data) => onPick(data.emoji)}
      lazyLoadEmojis
      previewConfig={{ showPreview: false }}
    />
  );
};

export default EmojiPanel;

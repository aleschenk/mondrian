import { open, rename } from "node:fs/promises";

/** A crash mid-write leaves the previous version of the file. */
export const writeAtomic = async (
  path: string,
  content: Uint8Array | string,
  mode?: number,
): Promise<void> => {
  const temporary = `${path}.tmp`;
  const file = await open(temporary, "w", mode);
  try {
    await file.writeFile(content);
    await file.sync();
  } finally {
    await file.close();
  }
  await rename(temporary, path);
};

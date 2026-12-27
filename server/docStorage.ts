import { mkdir, open, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { fileForDoc } from "./docNames.ts";

export interface DocStorage {
  /** The stored state, or `null` if the document doesn't exist yet. */
  load(name: string): Promise<Uint8Array | null>;
  store(name: string, state: Uint8Array): Promise<void>;
}

/** One file per document. A crash mid-write leaves the previous version. */
export const createDocStorage = async (dir: string): Promise<DocStorage> => {
  await mkdir(dir, { recursive: true });
  const pathOf = (name: string): string => {
    const file = fileForDoc(name);
    if (file === null) throw new Error(`Invalid document name: ${name}`);
    return join(dir, file);
  };
  return {
    load: async (name) => {
      try {
        return await readFile(pathOf(name));
      } catch (error) {
        // Any other error must surface: an unreadable page is not an empty one.
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    store: async (name, state) => {
      const path = pathOf(name);
      const temporary = `${path}.tmp`;
      const file = await open(temporary, "w");
      try {
        await file.writeFile(state);
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(temporary, path);
    },
  };
};

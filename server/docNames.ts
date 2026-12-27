const PAGE_NAME = /^page:([\w-]{1,64})$/;

/**
 * File for a document, or `null` if its name isn't one the app uses. Names come
 * from the network, so nothing else may reach the file system.
 */
export const fileForDoc = (name: string): string | null => {
  if (name === "workspace") return "workspace.yjs";
  const pageId = PAGE_NAME.exec(name)?.[1];
  return pageId === undefined ? null : `page-${pageId}.yjs`;
};

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PersistenceProvider } from "@/app/persistence/PersistenceContext";
import { PageTitle } from "@/domain/page/PageTitle";
import { BackupMenu } from "@/features/backup/BackupMenu";
import { createLocalPersistence } from "@/infrastructure/composition";
import { resetIndexedDb } from "@/infrastructure/yjs/testing";

const setup = () => {
  const persistence = createLocalPersistence();
  render(
    <PersistenceProvider value={persistence}>
      <BackupMenu />
    </PersistenceProvider>,
  );
  return { ...persistence, user: userEvent.setup() };
};

beforeEach(resetIndexedDb);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("exports a file that brings the pages back in an empty browser", async () => {
  const blobs: Blob[] = [];
  URL.createObjectURL = (blob) => {
    blobs.push(blob as Blob);
    return "blob:test";
  };
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  const first = setup();
  await first.workspace.ready;
  const page = first.workspace.create({
    parentId: null,
    title: PageTitle.of("Tareas"),
    kind: "database",
  });
  first.docs.create(page.id, "database");
  await waitFor(async () =>
    expect(await first.docs.readText(page.id)).toBe("\n"),
  );
  await first.user.click(screen.getByRole("button", { name: "Más opciones" }));
  await first.user.click(await screen.findByText("Exportar todo"));
  await waitFor(() => expect(blobs).toHaveLength(1));
  const text = await blobs[0].text();
  cleanup();
  resetIndexedDb();

  const second = setup();
  await second.user.upload(
    screen.getByLabelText("Archivo de respaldo"),
    new File([text], "respaldo.json", { type: "application/json" }),
  );

  await screen.findByText("Se agregó 1 página.");
  expect(second.workspace.list()).toEqual([page]);
  expect(await second.docs.readText(page.id)).toBe("\n");
});

it("explains why a file can't be imported", async () => {
  const { user } = setup();
  await user.upload(
    screen.getByLabelText("Archivo de respaldo"),
    new File(["{}"], "otro.json", { type: "application/json" }),
  );
  await screen.findByText("El archivo no es un respaldo de Mondrian.");
});

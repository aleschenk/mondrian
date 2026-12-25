import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import * as Y from "yjs";
import { DatabaseView } from "@/features/database/DatabaseView";
import { readDatabase } from "@/infrastructure/yjs/YjsDatabase";

afterEach(cleanup);

const setup = async (view: string) => {
  const ydoc = new Y.Doc();
  const user = userEvent.setup();
  render(<DatabaseView ydoc={ydoc} />);
  await user.click(await screen.findByRole("button", { name: view }));
  return { ydoc, user };
};

it("adds a row to a board column and edits it", async () => {
  const { ydoc, user } = await setup("Tablero");

  await user.click(screen.getByRole("button", { name: "Nueva fila en En curso" }));
  const dialog = within(await screen.findByRole("dialog"));
  await user.type(dialog.getByLabelText("Nombre"), "Comprar pan{Enter}");

  expect(screen.queryByRole("dialog")).toBeNull();
  screen.getByRole("button", { name: "Comprar pan" });
  const { schema, rows } = readDatabase(ydoc);
  const [status] = schema;
  if (status.type !== "select") throw new Error("expected a select");
  const row = rows.find((r) => r.title === "Comprar pan");
  expect(row?.values.get(status.id)).toEqual({
    type: "select",
    optionId: status.options.find((o) => o.name === "En curso")?.id,
  });
});

it("adds a group to the board", async () => {
  const { user } = await setup("Tablero");
  await user.type(screen.getByLabelText("Nuevo grupo"), "Bloqueado{Enter}");
  screen.getByRole("button", { name: "Nueva fila en Bloqueado" });
});

it("offers to create the date column, then adds rows on a day", async () => {
  const { ydoc, user } = await setup("Calendario");
  await user.click(screen.getByRole("button", { name: /Agregar columna/ }));

  screen.getByText("Sin fecha (2)");
  const [add] = screen.getAllByRole("button", { name: /^Nueva fila el/ });
  const date = add.getAttribute("aria-label")?.slice(-10);
  await user.click(add);
  await user.type(await screen.findByLabelText("Nombre"), "Cena{Enter}");

  const { schema, rows } = readDatabase(ydoc);
  const due = schema.find((p) => p.type === "date");
  const row = rows.find((r) => r.title === "Cena");
  expect(due?.name).toBe("Fecha");
  expect(due && row?.values.get(due.id)).toEqual({ type: "date", date });
});

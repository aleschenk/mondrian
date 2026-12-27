import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PersistenceProvider } from "@/app/persistence/PersistenceContext";
import { PageTitle } from "@/domain/page/PageTitle";
import { CommandPalette } from "@/features/command-palette/CommandPalette";
import { createLocalPersistence } from "@/infrastructure/composition";
import { resetIndexedDb } from "@/infrastructure/yjs/testing";
import { useUiStore } from "@/store/uiStore";

beforeEach(() => {
  resetIndexedDb();
  // jsdom lacks these, which cmdk needs.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  useUiStore.setState({ commandPaletteOpen: false });
  vi.unstubAllGlobals();
});

it("opens the match, not a new page, when typing before contents load", async () => {
  const { workspace, docs, sync } = createLocalPersistence();
  await workspace.ready;
  const page = workspace.create({ parentId: null, title: PageTitle.of("Recetas") });
  let resolveContent: (text: string) => void = () => undefined;
  const content = new Promise<string>((resolve) => {
    resolveContent = resolve;
  });
  const router = createRouter({
    routeTree: createRootRoute({
      component: CommandPalette,
      notFoundComponent: () => null,
    }),
    history: createMemoryHistory(),
  });
  render(
    <PersistenceProvider
      value={{ workspace, docs: { ...docs, readText: () => content }, sync }}
    >
      <RouterProvider router={router as never} />
    </PersistenceProvider>,
  );
  const user = userEvent.setup();
  await act(() => router.load());
  act(() => useUiStore.setState({ commandPaletteOpen: true }));

  await user.type(await screen.findByRole("combobox"), "limon");
  await user.keyboard("{Enter}");
  expect(workspace.list()).toHaveLength(1);

  await act(async () => resolveContent("Torta de limón"));
  await screen.findByText("limón");
  await user.keyboard("{Enter}");

  expect(workspace.list()).toHaveLength(1);
  expect(router.state.location.pathname).toBe(`/page/${page.id}`);
  workspace.destroy();
});

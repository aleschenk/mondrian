import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import "./index.css";
import { PersistenceProvider } from "@/app/persistence/PersistenceContext";
import { router } from "@/app/router";
import { createSyncedPersistence } from "@/infrastructure/composition";

const { protocol, host } = window.location;
const persistence = createSyncedPersistence(
  `${protocol === "https:" ? "wss" : "ws"}://${host}/sync`,
);

const rootElement = document.getElementById("root");
if (rootElement === null) throw new Error("Root element #root not found");

createRoot(rootElement).render(
  <StrictMode>
    <PersistenceProvider value={persistence}>
      <RouterProvider router={router} />
    </PersistenceProvider>
  </StrictMode>,
);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import "./index.css";
import { PersistenceProvider } from "@/app/persistence/PersistenceContext";
import { router } from "@/app/router";
import { createLocalPersistence } from "@/infrastructure/composition";

const persistence = createLocalPersistence();

const rootElement = document.getElementById("root");
if (rootElement === null) throw new Error("Root element #root not found");

createRoot(rootElement).render(
  <StrictMode>
    <PersistenceProvider value={persistence}>
      <RouterProvider router={router} />
    </PersistenceProvider>
  </StrictMode>,
);

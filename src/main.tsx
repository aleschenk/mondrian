import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import "./index.css";
import { AccountProvider, type Account } from "@/app/AccountContext";
import {
  PersistenceProvider,
  type PersistenceValue,
} from "@/app/persistence/PersistenceContext";
import { router } from "@/app/router";
import { LoginScreen } from "@/features/auth/LoginScreen";
import {
  fetchSession,
  finishSignOut,
  onSignedOutElsewhere,
  signIn,
  signOut,
} from "@/infrastructure/auth/session";
import {
  createLocalPersistence,
  createSyncedPersistence,
} from "@/infrastructure/composition";
import { useUiStore } from "@/store/uiStore";

const rootElement = document.getElementById("root");
if (rootElement === null) throw new Error("Root element #root not found");
const root = createRoot(rootElement);

const reload = (): void => window.location.reload();

const showApp = (
  persistence: PersistenceValue,
  account: Account | null,
): void => {
  root.render(
    <StrictMode>
      <AccountProvider value={account}>
        <PersistenceProvider value={persistence}>
          <RouterProvider router={router} />
        </PersistenceProvider>
      </AccountProvider>
    </StrictMode>,
  );
};

const showSyncedApp = (email: string | null): void => {
  const { protocol, host } = window.location;
  const persistence = createSyncedPersistence(
    `${protocol === "https:" ? "wss" : "ws"}://${host}/sync`,
  );
  showApp(
    persistence,
    email === null
      ? null
      : {
          kind: "signed-in",
          email,
          signOut: async () => {
            await signOut();
            reload();
          },
        },
  );
};

const start = async (): Promise<void> => {
  onSignedOutElsewhere(reload);
  await finishSignOut();
  const session = await fetchSession();
  if (session.kind !== "signed-out") {
    showSyncedApp(session.kind === "signed-in" ? session.email : null);
    return;
  }
  document.documentElement.classList.toggle(
    "dark",
    useUiStore.getState().theme === "dark",
  );
  root.render(
    <StrictMode>
      <LoginScreen
        clientId={session.clientId}
        origins={session.origins}
        onSignIn={async (credential) => {
          const result = await signIn(credential);
          if (result === "ok") reload();
          return result;
        }}
        onSkip={() =>
          showApp(createLocalPersistence(), {
            kind: "signed-out",
            signIn: reload,
          })
        }
      />
    </StrictMode>,
  );
};

void start();

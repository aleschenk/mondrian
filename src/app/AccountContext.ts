import { createContext, useContext } from "react";

export type Account =
  | Readonly<{
      kind: "signed-in";
      email: string;
      /** Also deletes the pages stored in this browser. */
      signOut: () => Promise<void>;
    }>
  /** Chose to go on without signing in: nothing is synced. */
  | Readonly<{ kind: "signed-out"; signIn: () => void }>;

/** `null` when there is no login, or it's not known (no connection). */
const AccountContext = createContext<Account | null>(null);

export const AccountProvider = AccountContext.Provider;

export const useAccount = (): Account | null => useContext(AccountContext);

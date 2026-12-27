import { useState } from "react";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "@/features/auth/GoogleButton";

type Props = Readonly<{
  clientId: string;
  /** Addresses from which signing in is possible. */
  origins: ReadonlyArray<string>;
  /** Reports the outcome; on `ok` whoever renders this moves on. */
  onSignIn: (credential: string) => Promise<"ok" | "not-allowed" | "failed">;
  onSkip: () => void;
}>;

const ERRORS = {
  "not-allowed": "Esa cuenta no tiene permiso para entrar.",
  failed: "No se pudo iniciar sesión. Probá de nuevo.",
} as const;

export const LoginScreen = ({ clientId, origins, onSignIn, onSkip }: Props) => {
  const [error, setError] = useState<keyof typeof ERRORS | null>(null);
  const canSignIn = origins.includes(window.location.origin);

  const onCredential = async (credential: string): Promise<void> => {
    setError(null);
    const result = await onSignIn(credential);
    if (result !== "ok") setError(result);
  };

  return (
    <main className="flex h-screen flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-3xl font-semibold">Mondrian</h1>
      {canSignIn ? (
        <GoogleButton
          clientId={clientId}
          onCredential={(credential) => void onCredential(credential)}
        />
      ) : (
        <p className="text-sm">
          Para iniciar sesión, entrá por{" "}
          <a href={origins[0]} className="underline">
            {origins[0]}
          </a>
        </p>
      )}
      {error !== null && (
        <p role="alert" className="text-sm text-danger">
          {ERRORS[error]}
        </p>
      )}
      <div className="flex max-w-xs flex-col items-center gap-1">
        <Button variant="ghost" size="sm" onClick={onSkip}>
          Seguir sin iniciar sesión
        </Button>
        <p className="text-xs text-muted-foreground">
          Se usan solo las páginas guardadas en este navegador, sin
          sincronizar.
        </p>
      </div>
    </main>
  );
};

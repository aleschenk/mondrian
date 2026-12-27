import { useEffect, useRef, useState } from "react";

type GoogleId = Readonly<{
  initialize: (
    options: Readonly<{
      client_id: string;
      callback: (response: Readonly<{ credential: string }>) => void;
    }>,
  ) => void;
  renderButton: (
    parent: HTMLElement,
    options: Readonly<Record<string, string | number>>,
  ) => void;
}>;

declare global {
  interface Window {
    google?: Readonly<{ accounts: Readonly<{ id: GoogleId }> }>;
  }
}

const loadGoogle = (): Promise<GoogleId> =>
  new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      if (window.google === undefined) reject(new Error("Google didn't load"));
      else resolve(window.google.accounts.id);
    };
    script.onerror = () => reject(new Error("Google didn't load"));
    document.head.append(script);
  });

/** Google requires its own button; its script loads only on this screen. */
export const GoogleButton = ({
  clientId,
  onCredential,
}: {
  clientId: string;
  onCredential: (credential: string) => void;
}) => {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(onCredential);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    latest.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let active = true;
    loadGoogle().then(
      (google) => {
        if (!active || container.current === null) return;
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => latest.current(credential),
        });
        google.renderButton(container.current, {
          theme: "outline",
          size: "large",
          text: "signin_with",
          locale: "es-419",
        });
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [clientId]);

  if (failed) {
    return (
      <p role="alert" className="text-sm text-danger">
        No se pudo cargar el botón de Google. Para iniciar sesión hace falta
        Internet.
      </p>
    );
  }
  return <div ref={container} className="min-h-11" />;
};

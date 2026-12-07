"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

// Formulaire qui, après envoi : se vide et rafraîchit la page tout de suite.
export function LiveForm({
  action,
  children,
  className,
  reset = true,
}: {
  action: (formData: FormData) => Promise<void>;
  children: React.ReactNode;
  className?: string;
  reset?: boolean;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0); // remonte les champs après envoi
  return (
    <form
      ref={ref}
      className={className}
      action={async (fd: FormData) => {
        setError(null);
        try {
          await action(fd);
          if (reset) {
            ref.current?.reset();
            setRound((r) => r + 1);
          }
          const d = ref.current?.closest("details");
          if (d) d.open = false;
        } catch (e) {
          setError(e instanceof Error ? e.message : "Erreur");
        }
        router.refresh();
      }}
    >
      <div key={round} className="contents">{children}</div>
      {error && <p className="mt-2 text-sm text-arrow-400">{error}</p>}
    </form>
  );
}

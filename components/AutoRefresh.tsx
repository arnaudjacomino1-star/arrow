"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Rafraîchit la page toutes les X secondes quand elle est visible (messagerie).
export function AutoRefresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { autoSync } from "@/app/(app)/sante/actions";

/** Met à jour en arrière-plan les services connectés (Withings, Oura…) à l'ouverture de la page. */
export function AutoSync() {
  const router = useRouter();
  useEffect(() => {
    let alive = true;
    autoSync()
      .then((n) => {
        if (alive && n > 0) router.refresh();
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [router]);
  return null;
}

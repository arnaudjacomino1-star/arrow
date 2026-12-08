"use client";

import { useEffect, useState } from "react";
import { saveSetLogs } from "@/app/(app)/seances/actions";
import { clearLogs, readPending } from "@/lib/offline";

/**
 * - Active le service worker (pages consultables sans réseau).
 * - Envoie les séries notées hors ligne dès que le réseau revient.
 * - Affiche un petit bandeau quand on est hors ligne.
 */
export function OfflineSync() {
  const [online, setOnline] = useState(true);
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const count = () => setWaiting(Object.keys(readPending()).length);
    const flush = async () => {
      const p = readPending();
      for (const [id, v] of Object.entries(p)) {
        try {
          await saveSetLogs(id, v.sessionId, v.logs);
          clearLogs(id);
        } catch {
          return; // toujours pas de réseau : on réessaiera
        }
      }
      count();
    };
    const up = () => {
      setOnline(true);
      flush();
    };
    const down = () => setOnline(false);
    setOnline(navigator.onLine);
    count();
    if (navigator.onLine) flush();
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    window.addEventListener("arrow-pending", count);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      window.removeEventListener("arrow-pending", count);
    };
  }, []);

  if (online && !waiting) return null;
  return (
    <div className="fixed left-1/2 top-2 z-50 -translate-x-1/2 rounded-full border border-amber-500/40 bg-night-950/95 px-4 py-1.5 text-xs text-amber-300 shadow-lg print:hidden">
      {online ? `⏳ Envoi de ${waiting} exercice(s) noté(s) hors ligne…` : `📴 Hors ligne${waiting ? ` · ${waiting} exercice(s) en attente d'envoi` : " · tes séries seront gardées sur le téléphone"}`}
    </div>
  );
}

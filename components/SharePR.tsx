"use client";

import { useState } from "react";

/** Partage l'image du record (feuille de partage du téléphone, sinon téléchargement). */
export function SharePR({ id, label = "📤 Partager" }: { id: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/pr-image/${id}`);
      if (!res.ok) throw new Error("image");
      const blob = await res.blob();
      const file = new File([blob], "record-arrow.png", { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: "Mon record Arrow Athletics" });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "record-arrow.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
    } catch {
      /* partage annulé ou impossible */
    }
    setBusy(false);
  };
  return (
    <button type="button" onClick={share} disabled={busy} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-zinc-300 hover:border-arrow-500 hover:text-white">
      {busy ? "…" : label}
    </button>
  );
}

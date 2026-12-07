"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Scanne un code-barres avec la caméra, puis ouvre la fiche produit dans Nutrition. */
export function BarcodeScanner({ date }: { date: string }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");

  useEffect(() => {
    if (!open) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: "environment" } },
          videoRef.current!,
          (result, _err, ctrl) => {
            if (result && !cancelled) {
              cancelled = true;
              ctrl.stop();
              router.push(`/nutrition?code=${encodeURIComponent(result.getText())}&d=${date}`);
            }
          }
        );
        stop = () => controls.stop();
        if (cancelled) stop();
      } catch {
        setError("Impossible d'ouvrir la caméra. Autorise l'accès à la caméra, ou tape le code à la main.");
      }
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [open, date, router]);

  return (
    <div className="space-y-2">
      {!open ? (
        <button type="button" className="btn-ghost w-full" onClick={() => { setError(""); setOpen(true); }}>
          📷 Scanner un code-barres
        </button>
      ) : (
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-xl border border-arrow-500/50 bg-black">
            <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-arrow-500/80 shadow-[0_0_12px_#ef4444]" />
          </div>
          <p className="text-center text-xs text-zinc-400">Place le code-barres dans le cadre…</p>
          <button type="button" className="btn-ghost w-full" onClick={() => setOpen(false)}>Fermer la caméra</button>
        </div>
      )}
      {error && <p className="text-xs text-arrow-400">{error}</p>}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) router.push(`/nutrition?code=${encodeURIComponent(manual.trim())}&d=${date}`);
        }}
      >
        <input className="input" inputMode="numeric" placeholder="…ou tape le code (ex : 3017620422003)" value={manual} onChange={(e) => setManual(e.target.value)} />
        <button className="btn-ghost">OK</button>
      </form>
    </div>
  );
}

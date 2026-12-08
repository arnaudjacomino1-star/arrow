"use client";

import { useEffect, useState } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * Propose d'installer l'appli sur l'écran d'accueil.
 * - Android / Chrome / Edge : vrai bouton « Installer ».
 * - iPhone / iPad (Safari) : explication en 2 gestes (Partager → Sur l'écran d'accueil).
 * Ne s'affiche pas si l'appli est déjà installée, ni si on l'a fermé.
 */
export function InstallPrompt({ always = false }: { always?: boolean }) {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    if (standalone) return;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem("arrow-install-dismissed") === "1";
    } catch {
      /* ignore */
    }
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(isIos);
    if (isIos && (always || !dismissed)) setShow(true);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
      if (always || !dismissed) setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, [always]);

  const close = () => {
    setShow(false);
    try {
      localStorage.setItem("arrow-install-dismissed", "1");
    } catch {
      /* ignore */
    }
  };

  if (always && installed) return <p className="text-sm text-emerald-300">✅ L&apos;appli est déjà installée sur cet appareil.</p>;
  if (always && !show) return <p className="text-sm text-zinc-400">Sur ordinateur : clique sur l&apos;icône d&apos;installation à droite de la barre d&apos;adresse (Chrome / Edge). Sur téléphone, ouvre ce site depuis le téléphone.</p>;
  if (!show) return null;

  return (
    <div className="card border-arrow-500/50 print:hidden">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-white">📲 Installe Arrow sur ton écran d&apos;accueil</p>
          {ios ? (
            <p className="mt-1 text-sm text-zinc-300">
              Dans Safari, appuie sur <span className="font-semibold">Partager</span> (le carré avec la flèche ↑) puis sur <span className="font-semibold">« Sur l&apos;écran d&apos;accueil »</span>. L&apos;appli s&apos;ouvrira en plein écran, avec les notifications.
            </p>
          ) : (
            <p className="mt-1 text-sm text-zinc-300">Plein écran, icône sur ton téléphone, ouverture plus rapide et notifications.</p>
          )}
        </div>
        {!always && (
          <button type="button" onClick={close} className="text-zinc-500 hover:text-white" aria-label="Fermer">✕</button>
        )}
      </div>
      {evt && (
        <button
          type="button"
          className="btn-primary mt-3"
          onClick={async () => {
            await evt.prompt();
            const r = await evt.userChoice;
            if (r.outcome === "accepted") setShow(false);
            setEvt(null);
          }}
        >
          Installer l&apos;appli
        </button>
      )}
    </div>
  );
}

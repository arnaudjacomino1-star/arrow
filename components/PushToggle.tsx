"use client";

import { useEffect, useState } from "react";
import { deletePushSubscription, savePushSubscription } from "@/app/(app)/notifications/push-actions";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function keyBytes(b64: string) {
  const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(s);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on" | "busy" | "nokey";

// Bouton « Activer les notifications sur ce téléphone ».
export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      if (!KEY) return setState("nokey");
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setState(ios && !standalone ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const enable = async () => {
    setState("busy");
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState(perm === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
      await savePushSubscription(sub.endpoint, navigator.userAgent);
      setState("on");
      setMsg("✓ Notifications activées sur cet appareil.");
    } catch (e) {
      setState("off");
      setMsg(e instanceof Error ? e.message : "Activation impossible");
    }
  };

  const disable = async () => {
    setState("busy");
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await deletePushSubscription(sub.endpoint).catch(() => {});
      await sub.unsubscribe().catch(() => {});
    }
    setState("off");
    setMsg("Notifications désactivées sur cet appareil.");
  };

  return (
    <div className="space-y-2 text-sm">
      {state === "loading" && <p className="text-zinc-500">…</p>}
      {state === "nokey" && <p className="text-zinc-500">Les notifications sur téléphone ne sont pas encore configurées (clés à ajouter dans Vercel).</p>}
      {state === "unsupported" && <p className="text-zinc-500">Ce navigateur ne gère pas les notifications push.</p>}
      {state === "ios-install" && (
        <p className="text-zinc-300">
          Sur iPhone : installe d&apos;abord Arrow sur l&apos;écran d&apos;accueil (Safari → Partager → « Sur l&apos;écran d&apos;accueil »), ouvre-la depuis l&apos;icône, puis reviens ici.
        </p>
      )}
      {state === "denied" && <p className="text-amber-300">Notifications bloquées. Autorise-les dans les réglages du téléphone (Réglages → Notifications → Arrow), puis recharge.</p>}
      {(state === "off" || state === "busy") && (
        <button type="button" onClick={enable} disabled={state === "busy"} className="btn-primary w-full">
          {state === "busy" ? "…" : "🔔 Activer les notifications sur ce téléphone"}
        </button>
      )}
      {state === "on" && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-emerald-400">✓ Notifications activées ici</span>
          <button type="button" onClick={disable} className="btn-ghost px-3 py-1.5 text-xs">Désactiver</button>
        </div>
      )}
      {msg && <p className="text-xs text-zinc-400">{msg}</p>}
    </div>
  );
}

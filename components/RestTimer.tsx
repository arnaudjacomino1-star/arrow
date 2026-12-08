"use client";

import { useEffect, useRef, useState } from "react";

// Lance le minuteur depuis n'importe où :
//   startRest(90, "Squat")
export function startRest(seconds: number, label?: string) {
  if (typeof window === "undefined" || !seconds || seconds <= 0) return;
  unlockAudio();
  window.dispatchEvent(new CustomEvent("arrow:rest", { detail: { seconds, label } }));
}

let audioCtx: AudioContext | null = null;
export function unlockAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch {
    /* pas de son, tant pis */
  }
}
export function beep(times = 3) {
  if (!audioCtx) return;
  for (let i = 0; i < times; i++) {
    const t = audioCtx.currentTime + i * 0.35;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = i === times - 1 ? 1320 : 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(audioCtx.destination);
    o.start(t);
    o.stop(t + 0.3);
  }
  try {
    navigator.vibrate?.([200, 100, 200, 100, 400]);
  } catch {
    /* */
  }
}

/** Un bip court (grave pour 3-2-1, aigu pour « GO »). */
export function tick(high = false) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.frequency.value = high ? 1320 : 660;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (high ? 0.45 : 0.18));
  o.connect(g).connect(audioCtx.destination);
  o.start(t);
  o.stop(t + 0.5);
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function RestTimer() {
  // On stocke l'heure de FIN : le décompte reste juste même si l'écran s'éteint.
  const [endAt, setEndAt] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [label, setLabel] = useState<string | undefined>();
  const [now, setNow] = useState(Date.now());
  const [finished, setFinished] = useState(false);
  const rang = useRef(false);

  useEffect(() => {
    const onRest = (e: Event) => {
      const { seconds, label } = (e as CustomEvent<{ seconds: number; label?: string }>).detail;
      setEndAt(Date.now() + seconds * 1000);
      setTotal(seconds);
      setLabel(label);
      setFinished(false);
      rang.current = false;
      setNow(Date.now());
    };
    window.addEventListener("arrow:rest", onRest);
    return () => window.removeEventListener("arrow:rest", onRest);
  }, []);

  useEffect(() => {
    if (!endAt) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [endAt]);

  if (!endAt && !finished) return null;

  const left = endAt ? Math.max(0, Math.ceil((endAt - now) / 1000)) : 0;
  if (endAt && left === 0 && !rang.current) {
    rang.current = true;
    beep();
    setTimeout(() => {
      setEndAt(null);
      setFinished(true);
    }, 0);
  }
  const pct = total ? Math.min(100, ((total - left) / total) * 100) : 100;
  const add = (d: number) => {
    unlockAudio();
    if (!endAt) {
      setEndAt(Date.now() + Math.max(5, d) * 1000);
      setTotal(Math.max(5, d));
      setFinished(false);
      rang.current = false;
      return;
    }
    setEndAt(Math.max(Date.now() + 1000, endAt + d * 1000));
    setTotal((t) => Math.max(1, t + d));
  };
  const close = () => {
    setEndAt(null);
    setFinished(false);
  };

  return (
    <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-50 px-3 pb-2 md:bottom-0 md:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className={`mx-auto max-w-xl overflow-hidden rounded-2xl border shadow-2xl backdrop-blur ${finished ? "border-emerald-500 bg-emerald-950/90" : "border-arrow-500/60 bg-night-900/95"}`}>
        <div className="h-1.5 bg-night-700">
          <div className={`h-full transition-[width] duration-300 ${finished ? "bg-emerald-500" : "bg-arrow-500"}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-wider text-zinc-400">{finished ? "C'est reparti !" : `Récup${label ? ` · ${label}` : ""}`}</p>
            <p className={`font-display text-4xl font-bold tabular-nums ${finished ? "text-emerald-400" : "text-white"}`}>{finished ? "GO" : fmt(left)}</p>
          </div>
          <button type="button" onClick={() => add(-15)} className="btn-ghost px-3">−15</button>
          <button type="button" onClick={() => add(15)} className="btn-ghost px-3">+15</button>
          <button type="button" onClick={close} className="btn-primary px-3">{finished ? "OK" : "Passer"}</button>
        </div>
      </div>
    </div>
  );
}

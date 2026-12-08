"use client";

import { useEffect, useState, useTransition } from "react";
import { clearLogs, queueLogs, readPending } from "@/lib/offline";
import { saveSetLogs } from "@/app/(app)/seances/actions";
import type { SetLog } from "@/lib/types";
import { estimate1RMFromSet } from "@/lib/strength";
import { startRest } from "./RestTimer";

// Charge prévue "80 kg" → "80" (pour pré-remplir). "70 %", "PDC" → vide.
function plannedKg(load: string | null): string {
  if (!load) return "";
  if (/%|pdc|rpe/i.test(load)) return "";
  const m = load.replace(",", ".").match(/\d+(\.\d+)?/);
  return m ? m[0] : "";
}

function firstNumber(reps: string | null): string {
  const m = (reps ?? "").match(/\d+/);
  return m ? m[0] : "";
}

export function SetTracker({
  id,
  sessionId,
  sets,
  reps,
  load,
  restSec,
  label,
  initial,
  targetKg,
  plannedLabel,
  prevBest,
}: {
  id: string;
  sessionId: string;
  sets: number | null;
  reps: string | null;
  load: string | null;
  restSec: number | null;
  label: string;
  initial: SetLog[];
  targetKg?: number | null;
  plannedLabel?: string | null;
  prevBest?: number | null;
}) {
  const count = Math.max(sets ?? 1, initial.length, 1);
  const [logs, setLogs] = useState<SetLog[]>(() =>
    Array.from({ length: count }, (_, i) => initial[i] ?? { reps: "", load: "", rpe: "", done: false })
  );
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(true);
  const [offline, setOffline] = useState(false);

  // Au chargement : reprendre les séries notées hors ligne et pas encore envoyées
  useEffect(() => {
    const local = readPending()[id];
    if (local) {
      setLogs(local.logs);
      setOffline(true);
    }
    const onSent = () => {
      if (!readPending()[id]) setOffline(false);
    };
    window.addEventListener("arrow-pending", onSent);
    return () => window.removeEventListener("arrow-pending", onSent);
  }, [id]);

  const persist = (next: SetLog[]) => {
    setSaved(false);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      queueLogs(id, sessionId, next);
      setOffline(true);
      setSaved(true);
      return;
    }
    start(async () => {
      try {
        await saveSetLogs(id, sessionId, next);
        clearLogs(id);
        setOffline(false);
      } catch {
        // pas de réseau (ou coupure) : on garde sur le téléphone, envoi automatique plus tard
        queueLogs(id, sessionId, next);
        setOffline(true);
      }
      setSaved(true);
    });
  };

  const planKg = targetKg != null ? String(targetKg) : plannedKg(load);
  const edit = (i: number, field: "reps" | "load" | "rpe", value: string) => {
    setLogs((l) => l.map((s, j) => (j === i ? { ...s, [field]: value } : s)));
    setSaved(false);
  };

  const toggle = (i: number) => {
    const wasDone = logs[i].done;
    const next = logs.map((s, j) =>
      j === i
        ? {
            reps: s.reps || (wasDone ? "" : firstNumber(reps)),
            load: s.load || (wasDone ? "" : planKg),
            rpe: s.rpe ?? "",
            done: !wasDone,
          }
        : s
    );
    setLogs(next);
    persist(next);
    if (!wasDone && restSec) startRest(restSec, label);
  };

  const addSet = () => {
    const last = logs[logs.length - 1];
    const next = [...logs, { reps: "", load: last?.load ?? "", rpe: "", done: false }];
    setLogs(next);
    persist(next);
  };
  const removeSet = () => {
    if (logs.length <= 1) return;
    const next = logs.slice(0, -1);
    setLogs(next);
    persist(next);
  };

  const plannedText = plannedLabel || [reps ? `${reps} reps` : null, load].filter(Boolean).join(" @ ") || "—";
  const best = logs
    .filter((s) => s.done)
    .map((s) => estimate1RMFromSet(Number(s.load), Number(s.reps), s.rpe ? Number(s.rpe) : null))
    .filter((v): v is number => v != null)
    .sort((a, b) => b - a)[0];
  const cols = "grid-cols-[1.6rem_1fr_1fr_1fr_2.4rem] sm:grid-cols-[2rem_1fr_4rem_4.6rem_3.6rem_2.4rem]";

  return (
    <div className="mt-3 space-y-1.5">
      <div className={`grid ${cols} items-center gap-1.5 px-1 text-[11px] uppercase tracking-wider text-zinc-500 sm:gap-2`}>
        <span>#</span>
        <span className="hidden sm:block">Prévu</span>
        <span className="text-center">Reps</span>
        <span className="text-center">Kg fait</span>
        <span className="text-center">RPE</span>
        <span />
      </div>
      {logs.map((s, i) => {
        const diff = s.done && s.load && planKg && Number(s.load) !== Number(planKg);
        return (
          <div
            key={i}
            className={`grid ${cols} items-center gap-1.5 rounded-lg px-1 py-1 sm:gap-2 ${s.done ? "bg-emerald-600/10" : ""}`}
          >
            <span className="text-center font-display font-bold text-zinc-400">{i + 1}</span>
            <span className="hidden truncate text-sm text-zinc-400 sm:block">{plannedText}</span>
            <input
              className="input h-9 px-2 text-center"
              inputMode="numeric"
              placeholder={firstNumber(reps)}
              value={s.reps}
              onChange={(e) => edit(i, "reps", e.target.value)}
              onBlur={() => !saved && persist(logs)}
            />
            <input
              className={`input h-9 px-2 text-center ${diff ? "border-amber-500 text-amber-300" : ""}`}
              inputMode="decimal"
              placeholder={planKg || "kg"}
              value={s.load}
              onChange={(e) => edit(i, "load", e.target.value.replace(",", "."))}
              onBlur={() => !saved && persist(logs)}
            />
            <input
              className="input h-9 px-1 text-center"
              inputMode="decimal"
              placeholder="—"
              value={s.rpe ?? ""}
              onChange={(e) => edit(i, "rpe", e.target.value.replace(",", "."))}
              onBlur={() => !saved && persist(logs)}
            />
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-label={s.done ? "Série non faite" : "Série faite"}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 font-bold ${s.done ? "border-emerald-500 bg-emerald-500 text-night-950" : "border-night-500 text-zinc-500 hover:border-emerald-500"}`}
            >
              ✓
            </button>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
        <button type="button" onClick={addSet} className="btn-ghost px-2.5 py-1 text-xs">+ Série</button>
        {logs.length > 1 && (
          <button type="button" onClick={removeSet} className="btn-ghost px-2.5 py-1 text-xs">− Série</button>
        )}
        {restSec ? (
          <button type="button" onClick={() => startRest(restSec, label)} className="btn-ghost px-2.5 py-1 text-xs">
            ⏱ Récup {restSec >= 60 ? `${Math.floor(restSec / 60)}:${String(restSec % 60).padStart(2, "0")}` : `${restSec} s`}
          </button>
        ) : null}
        {best ? <span className="text-zinc-400">1RM estimé : <span className="font-semibold text-arrow-400">{Math.round(best * 2) / 2} kg</span></span> : null}
        {best && prevBest && best > prevBest + 0.25 ? (
          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-semibold text-amber-300">🏆 Record ! (+{Math.round((best - prevBest) * 2) / 2} kg)</span>
        ) : null}
        <span className="ml-auto text-zinc-500">{pending ? "Enregistrement…" : offline ? "📴 Gardé sur le téléphone, envoi au retour du réseau" : saved ? "" : "Non enregistré"}</span>
      </div>
    </div>
  );
}

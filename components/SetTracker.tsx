"use client";

import { useState, useTransition } from "react";
import { saveSetLogs } from "@/app/(app)/seances/actions";
import type { SetLog } from "@/lib/types";
import { startRest } from "./RestTimer";

// Charge prévue "80 kg" → "80" (pour pré-remplir). "70 %", "PDC" → vide.
function plannedKg(load: string | null): string {
  if (!load) return "";
  if (/%|pdc|rpe/i.test(load)) return "";
  const m = load.replace(",", ".").match(/\d+(\.\d+)?/);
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
}: {
  id: string;
  sessionId: string;
  sets: number | null;
  reps: string | null;
  load: string | null;
  restSec: number | null;
  label: string;
  initial: SetLog[];
}) {
  const count = Math.max(sets ?? 1, initial.length, 1);
  const [logs, setLogs] = useState<SetLog[]>(() =>
    Array.from({ length: count }, (_, i) => initial[i] ?? { reps: "", load: "", done: false })
  );
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(true);

  const persist = (next: SetLog[]) => {
    setSaved(false);
    start(async () => {
      await saveSetLogs(id, sessionId, next);
      setSaved(true);
    });
  };

  const edit = (i: number, field: "reps" | "load", value: string) => {
    setLogs((l) => l.map((s, j) => (j === i ? { ...s, [field]: value } : s)));
    setSaved(false);
  };

  const toggle = (i: number) => {
    const wasDone = logs[i].done;
    const next = logs.map((s, j) =>
      j === i
        ? {
            reps: s.reps || (wasDone ? "" : reps ?? ""),
            load: s.load || (wasDone ? "" : plannedKg(load)),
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
    const next = [...logs, { reps: "", load: last?.load ?? "", done: false }];
    setLogs(next);
    persist(next);
  };
  const removeSet = () => {
    if (logs.length <= 1) return;
    const next = logs.slice(0, -1);
    setLogs(next);
    persist(next);
  };

  const plannedText = [reps ? `${reps} reps` : null, load].filter(Boolean).join(" @ ") || "—";

  return (
    <div className="mt-3 space-y-1.5">
      <div className="grid grid-cols-[2.2rem_1fr_4.2rem_4.8rem_2.4rem] items-center gap-2 px-1 text-[11px] uppercase tracking-wider text-zinc-500">
        <span>Série</span>
        <span>Prévu</span>
        <span className="text-center">Reps</span>
        <span className="text-center">Kg fait</span>
        <span />
      </div>
      {logs.map((s, i) => {
        const diff = s.done && s.load && plannedKg(load) && Number(s.load) !== Number(plannedKg(load));
        return (
          <div
            key={i}
            className={`grid grid-cols-[2.2rem_1fr_4.2rem_4.8rem_2.4rem] items-center gap-2 rounded-lg px-1 py-1 ${s.done ? "bg-emerald-600/10" : ""}`}
          >
            <span className="text-center font-display font-bold text-zinc-400">{i + 1}</span>
            <span className="truncate text-sm text-zinc-400">{plannedText}</span>
            <input
              className="input h-9 px-2 text-center"
              inputMode="numeric"
              placeholder={reps ?? ""}
              value={s.reps}
              onChange={(e) => edit(i, "reps", e.target.value)}
              onBlur={() => !saved && persist(logs)}
            />
            <input
              className={`input h-9 px-2 text-center ${diff ? "border-amber-500 text-amber-300" : ""}`}
              inputMode="decimal"
              placeholder={plannedKg(load) || "kg"}
              value={s.load}
              onChange={(e) => edit(i, "load", e.target.value.replace(",", "."))}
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
        <span className="ml-auto text-zinc-500">{pending ? "Enregistrement…" : saved ? "" : "Non enregistré"}</span>
      </div>
    </div>
  );
}

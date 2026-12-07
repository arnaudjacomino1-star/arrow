"use client";

import { useState } from "react";
import { brzycki, epley, estimate1RMFromSet, pctFromRpe, roundTo, RPE_REPS, RPE_VALUES } from "@/lib/strength";

const PCTS = [100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50];
const STEPS = [0.5, 1, 2.5, 5];

export function OneRmCalculator({ known }: { known?: { label: string; value: number }[] }) {
  const [load, setLoad] = useState("");
  const [reps, setReps] = useState("");
  const [rpe, setRpe] = useState("");
  const [direct, setDirect] = useState("");
  const [step, setStep] = useState(2.5);
  const [tab, setTab] = useState<"pct" | "rpe">("rpe");

  const l = Number(load.replace(",", "."));
  const r = Number(reps);
  const p = rpe ? Number(rpe.replace(",", ".")) : null;
  const fromSet = l > 0 && r >= 1 ? estimate1RMFromSet(l, r, p) : null;
  const oneRm = direct ? Number(direct.replace(",", ".")) || null : fromSet;
  const kg = (pct: number) => (oneRm ? roundTo((oneRm * pct) / 100, step) : null);

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="card-title">Calculateur 1RM & RPE</h2>
          <p className="text-sm text-zinc-400">Estime ton max à partir d&apos;une série, puis trouve la charge pour n&apos;importe quel % ou RPE.</p>
        </div>
        {known && known.length > 0 && (
          <select className="input w-auto" value="" onChange={(e) => {
              if (!e.target.value) return;
              setDirect(e.target.value);
              setLoad("");
              setReps("");
              setRpe("");
            }}>
            <option value="">Utiliser un de mes 1RM…</option>
            {known.map((k) => <option key={k.label} value={k.value}>{k.label} : {k.value} kg</option>)}
          </select>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <div className="rounded-lg border border-night-600 p-3">
          <p className="label">À partir d&apos;une série</p>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs text-zinc-400">Charge (kg)<input className="input mt-1" inputMode="decimal" value={load} onChange={(e) => { setLoad(e.target.value); setDirect(""); }} /></label>
            <label className="text-xs text-zinc-400">Reps<input className="input mt-1" inputMode="numeric" value={reps} onChange={(e) => { setReps(e.target.value); setDirect(""); }} /></label>
            <label className="text-xs text-zinc-400">RPE (option)<input className="input mt-1" inputMode="decimal" placeholder="10" value={rpe} onChange={(e) => { setRpe(e.target.value); setDirect(""); }} /></label>
          </div>
        </div>
        <p className="self-center text-center text-sm text-zinc-500">ou</p>
        <div className="rounded-lg border border-night-600 p-3">
          <p className="label">Je connais mon 1RM</p>
          <label className="text-xs text-zinc-400">1RM (kg)<input className="input mt-1" inputMode="decimal" value={direct} onChange={(e) => setDirect(e.target.value)} /></label>
        </div>
      </div>

      {oneRm ? (
        <>
          <div className="flex flex-wrap items-end gap-6 rounded-lg bg-night-950/60 p-4">
            <div>
              <p className="text-sm text-zinc-400">1RM {direct ? "" : "estimé"}</p>
              <p className="font-display text-5xl font-bold text-arrow-400">{Math.round(oneRm * 2) / 2} kg</p>
            </div>
            {!direct && fromSet && r <= 15 && (
              <p className="pb-1 text-xs text-zinc-500">
                Table RPE : {Math.round(fromSet)} kg · Epley : {Math.round(epley(l, r))} kg · Brzycki : {Math.round(brzycki(l, r))} kg
              </p>
            )}
            <label className="ml-auto text-xs text-zinc-400">
              Arrondi
              <select className="input mt-1 w-24" value={step} onChange={(e) => setStep(Number(e.target.value))}>
                {STEPS.map((s) => <option key={s} value={s}>{String(s).replace(".", ",")} kg</option>)}
              </select>
            </label>
          </div>

          <div className="flex gap-1 rounded-lg bg-night-950/60 p-1 text-sm">
            <button type="button" onClick={() => setTab("rpe")} className={`flex-1 rounded-md py-1.5 ${tab === "rpe" ? "bg-arrow-600 font-semibold" : "text-zinc-400"}`}>Grille RPE × reps</button>
            <button type="button" onClick={() => setTab("pct")} className={`flex-1 rounded-md py-1.5 ${tab === "pct" ? "bg-arrow-600 font-semibold" : "text-zinc-400"}`}>Pourcentages</button>
          </div>

          {tab === "pct" ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {PCTS.map((pc) => (
                <div key={pc} className="rounded-lg border border-night-600 p-2 text-center">
                  <p className="text-xs text-zinc-400">{pc} %</p>
                  <p className="font-display text-xl font-bold">{kg(pc)} kg</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-center text-sm">
                <thead>
                  <tr className="text-xs text-zinc-400">
                    <th className="p-1.5 text-left">Reps →<br />RPE ↓</th>
                    {RPE_REPS.map((n) => <th key={n} className="p-1.5">{n}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {RPE_VALUES.map((v) => (
                    <tr key={v} className="border-t border-night-700">
                      <td className="p-1.5 text-left font-semibold text-zinc-300">
                        {String(v).replace(".", ",")} <span className="text-[10px] font-normal text-zinc-500">{v === 10 ? "échec" : `${String(10 - v).replace(".", ",")} RIR`}</span>
                      </td>
                      {RPE_REPS.map((n) => {
                        const pc = pctFromRpe(n, v)!;
                        return (
                          <td key={n} className="p-1.5" title={`${pc} %`}>
                            <span className="font-semibold">{kg(pc)}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-zinc-500">
                Exemple : 5 reps à RPE 8 = tu aurais pu en faire 2 de plus. Table de référence RTS (Tuchscherer).
              </p>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm text-zinc-500">Entre une série (charge + reps, et RPE si tu l&apos;as noté) ou ton 1RM.</p>
      )}

      <details className="text-sm text-zinc-400">
        <summary className="cursor-pointer font-semibold text-zinc-300">C&apos;est quoi le RPE / RIR ?</summary>
        <ul className="mt-2 space-y-1 text-xs">
          <li><b>RPE 10</b> : échec, impossible de faire une rep de plus.</li>
          <li><b>RPE 9</b> = 1 RIR : il restait 1 rep en réserve.</li>
          <li><b>RPE 8</b> = 2 RIR · <b>RPE 7</b> = 3 RIR · <b>RPE 6</b> = 4 RIR (vitesse encore rapide).</li>
          <li>Les demi-points existent : RPE 8,5 = peut-être 2, sûrement 1 rep en réserve.</li>
        </ul>
      </details>
    </div>
  );
}

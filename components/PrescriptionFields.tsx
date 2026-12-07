"use client";

import { useRef, useState } from "react";
import { INTENSITY_TYPES, QUALITIES, qualityInfo, targetKg } from "@/lib/strength";

export type PrescriptionDefaults = {
  quality?: string | null;
  sets?: number | null;
  reps?: string | null;
  intensity_type?: string | null;
  intensity_value?: number | null;
  load?: string | null;
  rest_sec?: number | null;
  tempo?: string | null;
  notes?: string | null;
  block_id?: string | null;
};

// Champs d'un exercice programmé : objectif, séries, reps, intensité (kg / % / RPE / RIR),
// récup, tempo, bloc. Quand on choisit un objectif, les cases vides sont pré-remplies.
export function PrescriptionFields({
  d = {},
  blocks = [],
  oneRm,
}: {
  d?: PrescriptionDefaults;
  blocks?: { id: string; label: string }[];
  oneRm?: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [quality, setQuality] = useState(d.quality ?? "");
  const [type, setType] = useState(d.intensity_type ?? "");
  const [value, setValue] = useState(d.intensity_value != null ? String(d.intensity_value) : "");
  const [reps, setReps] = useState(d.reps ?? "");
  const q = qualityInfo(quality);

  const fill = (slug: string) => {
    setQuality(slug);
    const s = qualityInfo(slug)?.suggest;
    if (!s || !box.current) return;
    const set = (name: string, v: string | number | undefined) => {
      const el = box.current!.querySelector<HTMLInputElement>(`[name="${name}"]`);
      if (el && !el.value && v != null) el.value = String(v);
    };
    set("sets", s.sets);
    set("rest_sec", s.rest);
    if (!reps && s.reps) setReps(s.reps);
    if (!value && s.type) {
      setType(s.type);
      if (s.value != null) setValue(String(s.value));
    }
  };

  const kg = targetKg(type, value ? Number(value.replace(",", ".")) : null, reps, oneRm ?? null);

  return (
    <div ref={box} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <select className="input" name="quality" value={quality} onChange={(e) => fill(e.target.value)}>
          <option value="">Objectif (facultatif)…</option>
          {QUALITIES.map((x) => <option key={x.slug} value={x.slug}>{x.label}</option>)}
        </select>
        {blocks.length > 0 ? (
          <select className="input" name="block_id" defaultValue={d.block_id ?? ""}>
            <option value="">Hors bloc (séries classiques)</option>
            {blocks.map((b) => <option key={b.id} value={b.id}>Bloc {b.label}</option>)}
          </select>
        ) : (
          <input type="hidden" name="block_id" value="" />
        )}
      </div>
      {q && (
        <p className="rounded-md border px-2.5 py-1.5 text-xs" style={{ borderColor: `${q.color}66`, background: `${q.color}14` }}>
          <span className="font-semibold" style={{ color: q.color }}>{q.label}</span> · {q.reps} reps · {q.intensity} · récup {q.rest}
          <span className="block text-zinc-400">{q.tip}</span>
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input className="input" name="sets" inputMode="numeric" placeholder="Séries" defaultValue={d.sets ?? ""} />
        <input className="input" name="reps" placeholder="Reps / durée" value={reps} onChange={(e) => setReps(e.target.value)} />
        <div className="col-span-2 flex gap-2">
          <select className="input w-28 shrink-0" name="intensity_type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Intensité</option>
            {INTENSITY_TYPES.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
          </select>
          <input
            className="input"
            name="intensity_value"
            inputMode="decimal"
            placeholder={type === "pct" ? "ex : 80" : type === "rpe" ? "ex : 8" : type === "rir" ? "ex : 2" : type === "kg" ? "ex : 100" : "valeur"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={!type}
          />
        </div>
      </div>
      {type && type !== "kg" && (
        <p className="text-xs text-zinc-400">
          {kg
            ? <>≈ <span className="font-semibold text-arrow-400">{kg} kg</span> avec un 1RM de {oneRm} kg</>
            : oneRm
              ? "Indique les reps pour calculer la charge."
              : "La charge en kg sera calculée avec le 1RM de l'athlète (test Records ou estimé à partir de ses séries)."}
          {type === "rpe" && " · RPE 10 = échec, 9 = 1 rep en réserve, 8 = 2…"}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <input className="input" name="load" placeholder="Charge libre (PDC, élastique…)" defaultValue={d.load ?? ""} />
        <input className="input" name="rest_sec" inputMode="numeric" placeholder="Récup (s)" defaultValue={d.rest_sec ?? ""} />
        <input className="input col-span-2 sm:col-span-1" name="tempo" placeholder="Tempo (ex : 3-1-1-0)" defaultValue={d.tempo ?? ""} />
      </div>
      <input className="input" name="notes" placeholder="Notes (consignes, variante…)" defaultValue={d.notes ?? ""} />
    </div>
  );
}

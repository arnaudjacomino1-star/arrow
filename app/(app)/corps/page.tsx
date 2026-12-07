import { revalidatePath } from "next/cache";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LineChart } from "@/components/LineChart";
import { requireUser } from "@/lib/auth";
import type { BodyMeasurement } from "@/lib/types";
import { formatDate, num, round, str, today } from "@/lib/utils";

const MEASURES = [
  { key: "neck_cm", label: "Cou" },
  { key: "chest_cm", label: "Poitrine" },
  { key: "waist_cm", label: "Taille" },
  { key: "hips_cm", label: "Hanches" },
  { key: "arm_cm", label: "Bras" },
  { key: "thigh_cm", label: "Cuisse" },
  { key: "calf_cm", label: "Mollet" },
] as const;

const COMPO = [
  { key: "body_fat_pct", label: "Masse grasse" },
  { key: "muscle_pct", label: "Masse musculaire" },
  { key: "water_pct", label: "Eau" },
] as const;

async function addMeasurement(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const row: Record<string, unknown> = { user_id: user.id, date: str(formData.get("date")) ?? today(), notes: str(formData.get("notes")) };
  ["weight_kg", ...COMPO.map((c) => c.key), ...MEASURES.map((m) => m.key)].forEach((k) => (row[k] = num(formData.get(k))));
  const { error } = await supabase.from("body_measurements").insert(row);
  if (error) throw new Error(error.message);
  revalidatePath("/corps");
}

async function deleteMeasurement(formData: FormData) {
  "use server";
  const { supabase } = await requireUser();
  await supabase.from("body_measurements").delete().eq("id", String(formData.get("id")));
  revalidatePath("/corps");
}

export default async function CorpsPage() {
  const { supabase, profile, user } = await requireUser();
  const { data } = await supabase.from("body_measurements").select("*").eq("user_id", user.id).order("date", { ascending: true }).order("created_at");
  const rows = (data ?? []) as BodyMeasurement[];
  const weights = rows.filter((r) => r.weight_kg != null).map((r) => ({ date: r.date, value: Number(r.weight_kg) }));
  const fat = rows.filter((r) => r.body_fat_pct != null).map((r) => ({ date: r.date, value: Number(r.body_fat_pct) }));
  const last = weights.at(-1);
  const first = weights[0];
  const height = profile.height_cm ? Number(profile.height_cm) / 100 : null;
  const bmi = last && height ? last.value / (height * height) : null;
  const lastFat = fat.at(-1)?.value;

  return (
    <div className="space-y-6">
      <h1 className="h1">Corps</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <p className="label">Poids actuel</p>
          <p className="font-display text-4xl font-bold">{last ? `${last.value.toFixed(1)}` : "—"}<span className="ml-1 text-lg text-zinc-400">kg</span></p>
        </div>
        <div className="card">
          <p className="label">Évolution totale</p>
          <p className={`font-display text-4xl font-bold ${last && first && last.value - first.value > 0 ? "text-arrow-400" : "text-emerald-400"}`}>
            {last && first ? `${last.value - first.value > 0 ? "+" : ""}${(last.value - first.value).toFixed(1)}` : "—"}
            <span className="ml-1 text-lg text-zinc-400">kg</span>
          </p>
        </div>
        <div className="card">
          <p className="label">IMC</p>
          <p className="font-display text-4xl font-bold">{bmi ? round(bmi, 1) : "—"}</p>
          {!height && <p className="text-xs text-zinc-500">Renseigne ta taille dans ton profil.</p>}
        </div>
        <div className="card">
          <p className="label">Masse grasse</p>
          <p className="font-display text-4xl font-bold">{lastFat != null ? lastFat.toFixed(1) : "—"}<span className="ml-1 text-lg text-zinc-400">%</span></p>
          {lastFat != null && last && <p className="text-xs text-zinc-500">Masse maigre ≈ {round(last.value * (1 - lastFat / 100), 1)} kg</p>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title">Poids (kg)</h2>
            <div className="mt-4"><LineChart points={weights.slice(-60)} unit="kg" color="#ef4444" /></div>
          </div>
          {fat.length > 1 && (
            <div className="card">
              <h2 className="card-title">Masse grasse (%)</h2>
              <div className="mt-4"><LineChart points={fat.slice(-60)} unit="%" color="#8b5cf6" /></div>
            </div>
          )}
          <div className="card overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Poids</th>
                  <th>MG %</th>
                  <th>Muscle %</th>
                  {MEASURES.map((m) => <th key={m.key}>{m.label}</th>)}
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{formatDate(r.date, { day: "numeric", month: "short", year: "2-digit" })}</td>
                    <td className="font-semibold">{r.weight_kg ?? "—"}</td>
                    <td>{r.body_fat_pct ?? "—"}</td>
                    <td>{r.muscle_pct ?? "—"}</td>
                    {MEASURES.map((m) => <td key={m.key} className="text-zinc-400">{r[m.key] ?? "—"}</td>)}
                    <td>
                      <form action={deleteMeasurement}>
                        <input type="hidden" name="id" value={r.id} />
                        <ConfirmButton message="Supprimer cette mesure ?" className="text-zinc-500 hover:text-arrow-400">✕</ConfirmButton>
                      </form>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={12} className="py-6 text-center text-zinc-500">Aucune mesure pour l&apos;instant.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form action={addMeasurement} className="card h-fit space-y-4 lg:sticky lg:top-32">
          <h2 className="card-title">Nouvelle mesure</h2>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Date</label>
              <input className="input" type="date" name="date" defaultValue={today()} />
            </div>
            <div>
              <label className="label">Poids (kg)</label>
              <input className="input" name="weight_kg" inputMode="decimal" placeholder="75,4" />
            </div>
          </div>
          <div>
            <span className="label">Composition (%)</span>
            <div className="grid grid-cols-3 gap-2">
              {COMPO.map((c) => <input key={c.key} className="input" name={c.key} inputMode="decimal" placeholder={c.label} title={c.label} />)}
            </div>
          </div>
          <div>
            <span className="label">Mensurations (cm) — optionnel</span>
            <div className="grid grid-cols-2 gap-2">
              {MEASURES.map((m) => <input key={m.key} className="input" name={m.key} inputMode="decimal" placeholder={m.label} />)}
            </div>
          </div>
          <input className="input" name="notes" placeholder="Notes (à jeun, après séance…)" />
          <button className="btn-primary w-full">Enregistrer</button>
        </form>
      </div>
    </div>
  );
}

import { revalidatePath } from "next/cache";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LineChart } from "@/components/LineChart";
import { requireUser } from "@/lib/auth";
import type { SleepLog } from "@/lib/types";
import { addDays, formatDate, formatMinutes, num, str, today } from "@/lib/utils";

function minutesBetween(bed: string | null, wake: string | null): number | null {
  if (!bed || !wake) return null;
  const [bh, bm] = bed.split(":").map(Number);
  const [wh, wm] = wake.split(":").map(Number);
  let diff = wh * 60 + wm - (bh * 60 + bm);
  if (diff <= 0) diff += 24 * 60; // coucher avant minuit
  return diff;
}

async function addSleep(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const bedtime = str(formData.get("bedtime"));
  const wake = str(formData.get("wake_time"));
  const manual = num(formData.get("duration_h"));
  const { error } = await supabase.from("sleep_logs").insert({
    user_id: user.id,
    date: str(formData.get("date")) ?? today(),
    bedtime,
    wake_time: wake,
    duration_min: manual != null ? Math.round(manual * 60) : minutesBetween(bedtime, wake),
    quality: num(formData.get("quality")),
    awakenings: num(formData.get("awakenings")),
    notes: str(formData.get("notes")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/sommeil");
}

async function deleteSleep(formData: FormData) {
  "use server";
  const { supabase } = await requireUser();
  await supabase.from("sleep_logs").delete().eq("id", String(formData.get("id")));
  revalidatePath("/sommeil");
}

const QUALITY = ["", "Très mauvaise", "Mauvaise", "Moyenne", "Bonne", "Excellente"];

export default async function SommeilPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("sleep_logs").select("*").eq("user_id", user.id).order("date", { ascending: true });
  const rows = (data ?? []) as SleepLog[];
  const since7 = addDays(today(), -6);
  const last7 = rows.filter((r) => r.date >= since7);
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  const avgDuration = avg(last7.map((r) => r.duration_min).filter((v): v is number => v != null));
  const avgQuality = avg(last7.map((r) => r.quality).filter((v): v is number => v != null));
  const points = rows.filter((r) => r.duration_min != null).slice(-30).map((r) => ({ date: r.date, value: (r.duration_min as number) / 60 }));

  return (
    <div className="space-y-6">
      <h1 className="h1">Sommeil</h1>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card">
          <p className="label">Durée moyenne (7 j)</p>
          <p className={`font-display text-4xl font-bold ${avgDuration != null && avgDuration < 420 ? "text-arrow-400" : ""}`}>{formatMinutes(avgDuration != null ? Math.round(avgDuration) : null)}</p>
          <p className="text-xs text-zinc-500">Repère pour un sportif : 7 à 9 h par nuit.</p>
        </div>
        <div className="card">
          <p className="label">Qualité moyenne (7 j)</p>
          <p className="font-display text-4xl font-bold">{avgQuality != null ? avgQuality.toFixed(1) : "—"}<span className="ml-1 text-lg text-zinc-400">/ 5</span></p>
        </div>
        <div className="card">
          <p className="label">Nuits enregistrées</p>
          <p className="font-display text-4xl font-bold">{rows.length}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title">Durée des 30 dernières nuits (h)</h2>
            <div className="mt-4"><LineChart points={points} unit="h" color="#8b5cf6" /></div>
          </div>
          <div className="card overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr><th>Nuit du</th><th>Coucher</th><th>Lever</th><th>Durée</th><th>Qualité</th><th>Réveils</th><th>Notes</th><th /></tr>
              </thead>
              <tbody>
                {[...rows].reverse().slice(0, 60).map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{formatDate(addDays(r.date, -1), { weekday: "short", day: "numeric", month: "short" })}</td>
                    <td>{r.bedtime?.slice(0, 5) ?? "—"}</td>
                    <td>{r.wake_time?.slice(0, 5) ?? "—"}</td>
                    <td className="font-semibold">{formatMinutes(r.duration_min)}</td>
                    <td>{r.quality ? `${"★".repeat(r.quality)}${"☆".repeat(5 - r.quality)}` : "—"}</td>
                    <td>{r.awakenings ?? "—"}</td>
                    <td className="max-w-[200px] truncate text-zinc-400">{r.notes}</td>
                    <td>
                      <form action={deleteSleep}>
                        <input type="hidden" name="id" value={r.id} />
                        <ConfirmButton message="Supprimer cette nuit ?" className="text-zinc-500 hover:text-arrow-400">✕</ConfirmButton>
                      </form>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-zinc-500">Aucune nuit enregistrée.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <form action={addSleep} className="card h-fit space-y-4 lg:sticky lg:top-32">
          <h2 className="card-title">Ma nuit</h2>
          <div>
            <label className="label">Date du réveil</label>
            <input className="input" type="date" name="date" defaultValue={today()} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Coucher</label>
              <input className="input" type="time" name="bedtime" defaultValue="23:00" />
            </div>
            <div>
              <label className="label">Lever</label>
              <input className="input" type="time" name="wake_time" defaultValue="07:00" />
            </div>
          </div>
          <div>
            <label className="label">…ou durée réelle (h)</label>
            <input className="input" name="duration_h" inputMode="decimal" placeholder="7,5 (remplace coucher/lever)" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Qualité</label>
              <select className="input" name="quality" defaultValue="4">
                {[5, 4, 3, 2, 1].map((q) => <option key={q} value={q}>{q} · {QUALITY[q]}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Réveils</label>
              <input className="input" name="awakenings" type="number" min={0} defaultValue={0} />
            </div>
          </div>
          <input className="input" name="notes" placeholder="Notes (sieste, écran, caféine…)" />
          <button className="btn-primary w-full">Enregistrer</button>
        </form>
      </div>
    </div>
  );
}

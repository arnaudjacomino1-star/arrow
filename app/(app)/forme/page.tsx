import { AcwrCard } from "@/components/AcwrCard";
import { InjuryPanel, type Injury } from "@/components/InjuryPanel";
import { LineChart } from "@/components/LineChart";
import { WellnessForm } from "@/components/WellnessForm";
import { requireUser } from "@/lib/auth";
import { WELLNESS_ITEMS, wellnessColor, wellnessScore, type Wellness } from "@/lib/load";
import { addDays, formatDate, today } from "@/lib/utils";

export default async function FormePage() {
  const { supabase, user } = await requireUser();
  const t = today();
  const [{ data: wl }, { data: ss }, { data: inj }] = await Promise.all([
    supabase.from("wellness_logs").select("*").eq("user_id", user.id).gte("date", addDays(t, -29)).order("date"),
    supabase.from("workout_sessions").select("date, status, rpe, duration_min").eq("user_id", user.id).gte("date", addDays(t, -60)),
    supabase.from("injuries").select("*").eq("user_id", user.id).order("date_start", { ascending: false }),
  ]);
  const logs = (wl ?? []) as Wellness[];
  const todayLog = logs.find((l) => l.date === t) ?? null;
  const score = wellnessScore(todayLog);
  const c = wellnessColor(score);
  const series = logs.map((l) => ({ date: l.date, value: wellnessScore(l) ?? 0 }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Ma forme</h1>
        <p className="text-sm text-zinc-400">Forme du matin, charge d&apos;entraînement et blessures : tout ce qui aide à progresser sans se blesser.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="card-title">Forme sur 30 jours</h2>
              {score != null && <span className="font-display text-2xl font-bold" style={{ color: c.color }}>{score} %</span>}
            </div>
            {series.length >= 2 ? <LineChart points={series} unit=" %" decimals={0} color="#22c55e" height={180} /> : <p className="text-sm text-zinc-500">Remplis ton questionnaire chaque matin pour voir ta courbe.</p>}
            {logs.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <table className="table min-w-[520px] text-center text-sm">
                  <thead>
                    <tr className="text-xs text-zinc-500">
                      <th className="text-left">Jour</th>
                      {WELLNESS_ITEMS.map((i) => <th key={i.key}>{i.label.split(" ")[0]}</th>)}
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.slice(-7).reverse().map((l) => {
                      const s = wellnessScore(l);
                      return (
                        <tr key={l.date}>
                          <td className="text-left text-zinc-400">{formatDate(l.date, { weekday: "short", day: "numeric" })}</td>
                          {WELLNESS_ITEMS.map((i) => <td key={i.key} className={(l[i.key] ?? 3) <= 2 ? "text-arrow-400" : ""}>{l[i.key] ?? "—"}</td>)}
                          <td className="font-semibold" style={{ color: wellnessColor(s).color }}>{s ?? "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <AcwrCard sessions={(ss ?? []) as { date: string; status: string; rpe: number | null; duration_min: number | null }[]} today={t} />
        </div>
        <aside className="space-y-6">
          <div className="card">
            <h2 className="card-title mb-3">{todayLog ? "Forme du jour ✓" : "Comment tu te sens ce matin ?"}</h2>
            <WellnessForm current={todayLog} />
          </div>
          <InjuryPanel injuries={(inj ?? []) as Injury[]} userId={user.id} back="/forme" />
        </aside>
      </div>
    </div>
  );
}

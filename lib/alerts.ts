// =====================================================================
// Tableau d'alertes du coach : qui surveiller aujourd'hui ?
// Calculé en quelques requêtes groupées pour tous les athlètes.
// =====================================================================
import { acwr, wellnessScore, type Wellness } from "@/lib/load";
import type { createClient } from "@/lib/supabase/server";
import { addDays, today } from "@/lib/utils";

export interface AthleteAlert {
  id: string;
  name: string;
  level: 0 | 1 | 2; // 0 = RAS, 1 = à surveiller, 2 = urgent
  items: { icon: string; text: string; level: 1 | 2 }[];
  wellness: number | null;
  acwr: number | null;
  lastActivity: string | null;
}

export async function coachAlerts(supabase: ReturnType<typeof createClient>, athletes: { id: string; full_name: string | null }[]) {
  const ids = athletes.map((a) => a.id);
  if (!ids.length) return [] as AthleteAlert[];
  const t = today();
  const [{ data: w }, { data: s }, { data: inj }] = await Promise.all([
    supabase.from("wellness_logs").select("*").in("user_id", ids).gte("date", addDays(t, -14)),
    supabase.from("workout_sessions").select("user_id, date, status, rpe, duration_min").in("user_id", ids).gte("date", addDays(t, -35)).lte("date", t),
    supabase.from("injuries").select("user_id, zone, status, severity").in("user_id", ids).eq("status", "active"),
  ]);
  const wells = (w ?? []) as (Wellness & { user_id: string })[];
  const sess = (s ?? []) as { user_id: string; date: string; status: string; rpe: number | null; duration_min: number | null }[];
  const injuries = (inj ?? []) as { user_id: string; zone: string; severity: number | null }[];

  return athletes
    .map((a): AthleteAlert => {
      const items: AthleteAlert["items"] = [];
      const myW = wells.filter((x) => x.user_id === a.id).sort((x, y) => (x.date < y.date ? 1 : -1));
      const todayW = myW.find((x) => x.date === t) ?? null;
      const score = wellnessScore(todayW);
      if (score != null && score < 35) items.push({ icon: "🔴", text: `Forme très basse ce matin (${score} %)`, level: 2 });
      else if (score != null && score < 50) items.push({ icon: "🟠", text: `Forme basse ce matin (${score} %)`, level: 1 });
      // tendance : 3 derniers jours sous 50 %
      const last3 = myW.slice(0, 3).map((x) => wellnessScore(x)).filter((x): x is number => x != null);
      if (last3.length === 3 && last3.every((x) => x < 50) && !(score != null && score < 50)) items.push({ icon: "📉", text: "Forme sous 50 % trois jours de suite", level: 1 });
      if (todayW?.pain) items.push({ icon: "🩹", text: `Douleur signalée : ${todayW.pain}`, level: 2 });
      for (const i of injuries.filter((x) => x.user_id === a.id)) items.push({ icon: "🚑", text: `Blessure en cours : ${i.zone}`, level: (i.severity ?? 1) >= 2 ? 2 : 1 });

      const mine = sess.filter((x) => x.user_id === a.id);
      const ratio = acwr(mine, t).ratio;
      if (ratio != null && ratio > 1.5) items.push({ icon: "⚡", text: `Pic de charge (ACWR ${ratio})`, level: 2 });
      else if (ratio != null && ratio > 1.3) items.push({ icon: "⚠️", text: `Charge qui monte vite (ACWR ${ratio})`, level: 1 });

      const missed = mine.filter((x) => x.status === "prevue" && x.date < t && x.date >= addDays(t, -7)).length;
      if (missed >= 2) items.push({ icon: "📅", text: `${missed} séances prévues non faites cette semaine`, level: missed >= 3 ? 2 : 1 });
      else if (missed === 1) items.push({ icon: "📅", text: "1 séance prévue non faite cette semaine", level: 1 });

      const lastS = mine.filter((x) => x.status === "faite").map((x) => x.date).sort().pop() ?? null;
      const lastW = myW[0]?.date ?? null;
      const lastActivity = [lastS, lastW].filter(Boolean).sort().pop() ?? null;
      if (!lastActivity || lastActivity < addDays(t, -7)) items.push({ icon: "💤", text: lastActivity ? `Aucune activité depuis le ${lastActivity.split("-").reverse().join("/")}` : "Aucune activité depuis plus de 2 semaines", level: 1 });

      const level = (items.some((i) => i.level === 2) ? 2 : items.length ? 1 : 0) as 0 | 1 | 2;
      return { id: a.id, name: a.full_name ?? "Athlète", level, items, wellness: score, acwr: ratio, lastActivity };
    })
    .sort((x, y) => y.level - x.level || y.items.length - x.items.length || x.name.localeCompare(y.name));
}

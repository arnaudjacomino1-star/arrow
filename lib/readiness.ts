// =====================================================================
// Disponibilité du jour : forme du matin + charge (ACWR) + blessures.
// Sert à proposer d'alléger une séance et au tableau d'alertes du coach.
// =====================================================================
import { acwr, wellnessScore, type Wellness } from "@/lib/load";
import type { createClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/utils";

export interface Readiness {
  wellness: number | null;
  pain: string | null;
  acwr: number | null;
  injuries: { zone: string; status: string }[];
  level: "ok" | "leger" | "fort";
  reasons: string[];
}

export async function readinessOf(supabase: ReturnType<typeof createClient>, userId: string, date: string): Promise<Readiness> {
  const [{ data: w }, { data: s }, { data: inj }] = await Promise.all([
    supabase.from("wellness_logs").select("*").eq("user_id", userId).gte("date", addDays(date, -1)).lte("date", date).order("date", { ascending: false }).limit(1),
    supabase.from("workout_sessions").select("date, status, rpe, duration_min").eq("user_id", userId).gte("date", addDays(date, -35)).lte("date", date),
    supabase.from("injuries").select("zone, status").eq("user_id", userId).in("status", ["active", "reprise"]),
  ]);
  const well = (w?.[0] ?? null) as Wellness | null;
  const score = wellnessScore(well);
  const ratio = acwr((s ?? []) as { date: string; status: string; rpe: number | null; duration_min: number | null }[], date).ratio;
  const injuries = (inj ?? []) as { zone: string; status: string }[];
  const reasons: string[] = [];
  let pts = 0;
  if (score != null && score < 35) { reasons.push(`forme très basse (${score} %)`); pts += 2; }
  else if (score != null && score < 50) { reasons.push(`forme basse (${score} %)`); pts += 1; }
  if (well?.pain) { reasons.push(`douleur signalée : ${well.pain}`); pts += 1; }
  if (ratio != null && ratio > 1.5) { reasons.push(`charge en pic (ACWR ${ratio})`); pts += 2; }
  else if (ratio != null && ratio > 1.3) { reasons.push(`charge qui monte vite (ACWR ${ratio})`); pts += 1; }
  if (injuries.some((i) => i.status === "active")) { reasons.push(`blessure en cours (${injuries.filter((i) => i.status === "active").map((i) => i.zone).join(", ")})`); pts += 1; }
  return { wellness: score, pain: well?.pain ?? null, acwr: ratio, injuries, level: pts >= 2 ? "fort" : pts === 1 ? "leger" : "ok", reasons };
}

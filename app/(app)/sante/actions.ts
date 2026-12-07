"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { HealthImportResult } from "@/lib/appleHealth";
import { createHash, randomBytes } from "crypto";
import { PROVIDERS, type ProviderId } from "@/lib/connectors";
import { runSync } from "@/lib/healthSync";

function chunks<T>(arr: T[], size = 500): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export async function importAppleHealth(data: HealthImportResult) {
  const { supabase, user } = await requireUser();
  const now = new Date().toISOString();

  // 1. Résumés journaliers
  const dailyRows = data.days
    .filter((d) => d.steps != null || d.active_kcal != null || d.resting_hr != null || d.hrv != null || d.vo2max != null || d.glucose_avg != null)
    .map((d) => ({
      user_id: user.id,
      date: d.date,
      steps: d.steps,
      active_kcal: d.active_kcal,
      resting_hr: d.resting_hr,
      hrv: d.hrv,
      vo2max: d.vo2max,
      glucose_avg: d.glucose_avg,
      glucose_min: d.glucose_min,
      glucose_max: d.glucose_max,
      glucose_tir: d.glucose_tir,
      source: "apple_health",
      updated_at: now,
    }));
  for (const part of chunks(dailyRows)) {
    const { error } = await supabase.from("health_daily").upsert(part, { onConflict: "user_id,date" });
    if (error) return { ok: false, message: `Santé : ${error.message}` };
  }

  // 2. Poids et masse grasse → onglet Corps
  const bodyRows = data.days
    .filter((d) => d.weight_kg != null || d.body_fat_pct != null)
    .map((d) => ({
      user_id: user.id,
      date: d.date,
      weight_kg: d.weight_kg,
      body_fat_pct: d.body_fat_pct,
      notes: "Importé d'Apple Santé",
      external_id: `ah:${d.date}`,
    }));
  for (const part of chunks(bodyRows)) {
    const { error } = await supabase.from("body_measurements").upsert(part, { onConflict: "user_id,external_id" });
    if (error) return { ok: false, message: `Poids : ${error.message}` };
  }

  // 3. Sommeil → onglet Sommeil
  const sleepRows = data.sleeps.map((s) => ({
    user_id: user.id,
    date: s.date,
    bedtime: s.bedtime,
    wake_time: s.wake_time,
    duration_min: s.duration_min,
    notes: "Importé d'Apple Santé",
    external_id: `ah:${s.date}`,
  }));
  for (const part of chunks(sleepRows)) {
    const { error } = await supabase.from("sleep_logs").upsert(part, { onConflict: "user_id,external_id" });
    if (error) return { ok: false, message: `Sommeil : ${error.message}` };
  }

  // 4. Séances → calendrier (sans écraser ce que tu as modifié ensuite : RPE, notes…)
  const sessionRows = data.workouts.map((w) => ({
    user_id: user.id,
    created_by: user.id,
    title: w.title,
    date: w.date,
    sport: w.sport,
    duration_min: w.duration_min,
    status: "faite",
    notes: [
      `Importé d'Apple Santé (${w.source})`,
      w.distance_km ? `${w.distance_km} km` : null,
      w.kcal ? `${w.kcal} kcal` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    external_id: `ah:${w.start}`,
  }));
  for (const part of chunks(sessionRows)) {
    const { error } = await supabase.from("workout_sessions").upsert(part, { onConflict: "user_id,external_id", ignoreDuplicates: true });
    if (error) return { ok: false, message: `Séances : ${error.message}` };
  }

  await supabase.from("health_imports").insert({ user_id: user.id, source: "apple_health", days: data.days.length, workouts: data.workouts.length });

  revalidatePath("/sante");
  revalidatePath("/corps");
  revalidatePath("/sommeil");
  revalidatePath("/seances");
  return {
    ok: true,
    message: `${dailyRows.length} jours, ${sleepRows.length} nuits, ${bodyRows.length} pesées et ${sessionRows.length} séances importés.`,
  };
}

// ---------- Connexions directes ----------

export async function syncNow(formData: FormData) {
  const { supabase, user } = await requireUser();
  const p = String(formData.get("provider")) as ProviderId;
  if (!PROVIDERS.some((x) => x.id === p)) return;
  try {
    await runSync(supabase, user.id, p, 30);
  } catch {
    // l'erreur est enregistrée et affichée sur la page
  }
  revalidatePath("/sante");
}

export async function disconnectProvider(formData: FormData) {
  const { supabase, user } = await requireUser();
  await supabase.from("health_connections").delete().eq("user_id", user.id).eq("provider", String(formData.get("provider")));
  revalidatePath("/sante");
}

/** Synchronise en arrière-plan les services pas mis à jour depuis plus de 6 h. */
export async function autoSync(): Promise<number> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("health_connections").select("provider, last_sync_at").eq("user_id", user.id);
  let n = 0;
  for (const c of (data ?? []) as { provider: ProviderId; last_sync_at: string | null }[]) {
    if (c.last_sync_at && Date.now() - new Date(c.last_sync_at).getTime() < 6 * 3600_000) continue;
    try {
      await runSync(supabase, user.id, c.provider, 7);
      n++;
    } catch {
      /* erreur visible sur la page Santé */
    }
  }
  if (n) revalidatePath("/sante");
  return n;
}

/** Crée (ou remplace) le jeton personnel du raccourci iPhone. Il n'est affiché qu'une fois. */
export async function createPushToken(): Promise<string> {
  const { supabase, user } = await requireUser();
  const token = randomBytes(24).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  const { error } = await supabase.from("health_push_tokens").upsert({ user_id: user.id, token_hash: hash, created_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
  revalidatePath("/sante");
  return token;
}

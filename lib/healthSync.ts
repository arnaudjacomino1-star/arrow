import type { SupabaseClient } from "@supabase/supabase-js";
import { refreshIfNeeded, syncProvider, type ProviderId, type SyncData, type Tokens } from "@/lib/connectors";

const PREFIX: Record<ProviderId, string> = { withings: "wi", oura: "ou", polar: "po", dexcom: "dx" };

/** Retire les valeurs vides et regroupe les lignes qui ont les mêmes colonnes
 *  (pour ne jamais effacer une donnée existante avec du vide). */
function groupByKeys<T extends Record<string, unknown>>(rows: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const clean = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null && v !== undefined)) as T;
    const sig = Object.keys(clean).sort().join(",");
    groups.set(sig, [...(groups.get(sig) ?? []), clean]);
  }
  return Array.from(groups.values());
}

async function save(supabase: SupabaseClient, userId: string, p: ProviderId, data: SyncData) {
  const now = new Date().toISOString();
  const pre = PREFIX[p];

  const daily = data.daily
    .filter((d) => Object.entries(d).some(([k, v]) => k !== "date" && v != null))
    .map((d) => ({ ...d, user_id: userId, source: p, updated_at: now }));
  for (const g of groupByKeys(daily)) {
    const { error } = await supabase.from("health_daily").upsert(g, { onConflict: "user_id,date" });
    if (error) throw new Error(error.message);
  }

  const body = data.body
    .filter((b) => b.weight_kg != null || b.body_fat_pct != null)
    .map((b) => ({ ...b, user_id: userId, notes: `Importé de ${p}`, external_id: `${pre}:${b.date}` }));
  for (const g of groupByKeys(body)) {
    const { error } = await supabase.from("body_measurements").upsert(g, { onConflict: "user_id,external_id" });
    if (error) throw new Error(error.message);
  }

  const sleeps = data.sleeps.map((s) => ({ ...s, user_id: userId, notes: `Importé de ${p}`, external_id: `${pre}:${s.date}` }));
  for (const g of groupByKeys(sleeps)) {
    const { error } = await supabase.from("sleep_logs").upsert(g, { onConflict: "user_id,external_id" });
    if (error) throw new Error(error.message);
  }

  const sessions = data.workouts.map((w) => ({
    user_id: userId,
    created_by: userId,
    title: w.title,
    date: w.date,
    sport: w.sport,
    duration_min: w.duration_min,
    status: "faite",
    notes: w.notes,
    external_id: `${pre}:${w.id}`,
  }));
  for (const g of groupByKeys(sessions)) {
    const { error } = await supabase.from("workout_sessions").upsert(g, { onConflict: "user_id,external_id", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }

  return { days: daily.length, sleeps: sleeps.length, body: body.length, workouts: sessions.length };
}

/** Synchronise un service pour l'utilisateur connecté. */
export async function runSync(supabase: SupabaseClient, userId: string, p: ProviderId, days: number) {
  const { data: conn } = await supabase.from("health_connections").select("*").eq("user_id", userId).eq("provider", p).maybeSingle();
  if (!conn) throw new Error("Service non connecté.");
  let tokens: Tokens = {
    access_token: conn.access_token,
    refresh_token: conn.refresh_token,
    expires_at: conn.expires_at,
    external_user_id: conn.external_user_id,
  };
  try {
    const fresh = await refreshIfNeeded(p, tokens);
    if (fresh) {
      tokens = fresh;
      await supabase
        .from("health_connections")
        .update({ access_token: fresh.access_token, refresh_token: fresh.refresh_token, expires_at: fresh.expires_at })
        .eq("user_id", userId)
        .eq("provider", p);
    }
    const data = await syncProvider(p, tokens, days);
    const counts = await save(supabase, userId, p, data);
    await supabase.from("health_connections").update({ last_sync_at: new Date().toISOString(), last_error: null }).eq("user_id", userId).eq("provider", p);
    return counts;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await supabase.from("health_connections").update({ last_error: msg.slice(0, 500) }).eq("user_id", userId).eq("provider", p);
    throw new Error(msg);
  }
}

export function redirectUriFor(origin: string, p: ProviderId) {
  return `${process.env.APP_URL || origin}/api/connect/${p}/callback`;
}

// =====================================================================
// Progression automatique des charges : quand une séance est passée en
// « faite » et qu'un exercice est réussi, la prochaine séance prévue qui
// contient le même exercice gagne quelques kilos.
// =====================================================================
import type { createClient } from "@/lib/supabase/server";
import type { SetLog } from "@/lib/types";

type DB = ReturnType<typeof createClient>;
interface Row {
  id: string;
  exercise_id: string | null;
  sets: number | null;
  reps: string | null;
  load: string | null;
  intensity_type: string | null;
  intensity_value: number | null;
  set_logs: SetLog[] | null;
  notes: string | null;
  exercises: { name: string } | null;
}

const firstInt = (s: string | null | undefined) => {
  const m = String(s ?? "").match(/\d+/);
  return m ? Number(m[0]) : null;
};

/** L'exercice est réussi : toutes les séries prévues faites, reps atteintes, RPE pas dépassé. */
function succeeded(r: Row) {
  const logs = (r.set_logs ?? []).filter((l) => l.done);
  const planned = r.sets ?? logs.length;
  if (!planned || logs.length < planned) return false;
  const target = firstInt(r.reps);
  if (target && logs.some((l) => (Number(l.reps) || 0) < target)) return false;
  if (r.intensity_type === "rpe" && r.intensity_value != null && logs.some((l) => l.rpe && Number(l.rpe) > Number(r.intensity_value))) return false;
  return logs.some((l) => Number(l.load) > 0);
}

function increment(name: string) {
  if (/haltère|kettlebell/i.test(name)) return 2;
  if (/squat|soulevé|deadlift|presse|hip thrust|good morning|rack pull/i.test(name)) return 5;
  return 2.5;
}

export async function applyAutoProgression(supabase: DB, sessionId: string) {
  const { data: s } = await supabase.from("workout_sessions").select("user_id, date").eq("id", sessionId).single();
  if (!s) return [];
  const { data: rows } = await supabase
    .from("session_exercises")
    .select("id, exercise_id, sets, reps, load, intensity_type, intensity_value, set_logs, notes, exercises(name)")
    .eq("session_id", sessionId);
  const ok = ((rows ?? []) as unknown as Row[]).filter((r) => r.exercise_id && succeeded(r));
  if (!ok.length) return [];

  // Prochaines séances prévues de la même personne
  const { data: next } = await supabase
    .from("workout_sessions")
    .select("id, date")
    .eq("user_id", s.user_id)
    .eq("status", "prevue")
    .gt("date", s.date)
    .order("date")
    .limit(20);
  const nextIds = ((next ?? []) as { id: string; date: string }[]).map((n) => n.id);
  if (!nextIds.length) return [];
  const { data: future } = await supabase
    .from("session_exercises")
    .select("id, session_id, exercise_id, load, intensity_type, intensity_value, notes")
    .in("session_id", nextIds)
    .in("exercise_id", ok.map((r) => r.exercise_id!));
  const order = new Map(nextIds.map((id, i) => [id, i]));
  const done: string[] = [];
  const dd = s.date.split("-").reverse().slice(0, 2).join("/");

  for (const r of ok) {
    const cands = ((future ?? []) as { id: string; session_id: string; exercise_id: string; load: string | null; intensity_type: string | null; intensity_value: number | null; notes: string | null }[])
      .filter((f) => f.exercise_id === r.exercise_id)
      .sort((a, b) => (order.get(a.session_id) ?? 0) - (order.get(b.session_id) ?? 0));
    const f = cands[0];
    if (!f || (f.notes ?? "").includes(`séance du ${dd} réussie`)) continue;
    const name = r.exercises?.name ?? "";
    const inc = increment(name);
    const upd: Record<string, unknown> = {};
    if (f.intensity_type === "kg" && f.intensity_value != null) upd.intensity_value = Number(f.intensity_value) + inc;
    else {
      const m = f.load?.match(/^(\d+(?:[.,]\d+)?)\s*kg/i);
      if (m) upd.load = `${String(Number(m[1].replace(",", ".")) + inc).replace(".", ",")} kg`;
    }
    // % / RPE : la charge suit déjà le 1RM estimé, on ne touche pas
    if (!Object.keys(upd).length) continue;
    upd.notes = `↗ +${String(inc).replace(".", ",")} kg (séance du ${dd} réussie)${f.notes ? `\n${f.notes}` : ""}`;
    await supabase.from("session_exercises").update(upd).eq("id", f.id);
    done.push(`${name} +${String(inc).replace(".", ",")} kg`);
  }
  return done;
}

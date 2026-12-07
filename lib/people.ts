import type { createClient } from "@/lib/supabase/server";

/** Athlètes suivis et groupes du coach connecté (vide pour un athlète). */
export async function myPeople(supabase: ReturnType<typeof createClient>, userId: string, isStaff: boolean) {
  if (!isStaff) return { athletes: [], groups: [] };
  const { data: links } = await supabase.from("coach_athletes").select("athlete_id").eq("coach_id", userId);
  const ids = (links ?? []).map((l: { athlete_id: string }) => l.athlete_id);
  const { data: a } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids).order("full_name") : { data: [] };
  const { data: g } = await supabase.from("training_groups").select("id, name").eq("coach_id", userId).order("name");
  return { athletes: (a ?? []) as { id: string; full_name: string | null }[], groups: (g ?? []) as { id: string; name: string }[] };
}

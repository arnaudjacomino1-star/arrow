import type { createClient } from "@/lib/supabase/server";

/** Personnes avec qui je peux échanger : mes coachs + mes athlètes. */
export async function myContacts(supabase: ReturnType<typeof createClient>, me: string) {
  const { data: links } = await supabase.from("coach_athletes").select("coach_id, athlete_id").or(`coach_id.eq.${me},athlete_id.eq.${me}`);
  const ids = Array.from(new Set(((links ?? []) as { coach_id: string; athlete_id: string }[]).map((l) => (l.coach_id === me ? l.athlete_id : l.coach_id))));
  if (!ids.length) return [];
  const { data } = await supabase.from("profiles").select("id, full_name, avatar_url, role").in("id", ids).order("full_name");
  return (data ?? []) as { id: string; full_name: string | null; avatar_url: string | null; role: string }[];
}

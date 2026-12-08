import type { SessionContent } from "@/lib/programs";
import type { createClient } from "@/lib/supabase/server";

type DB = ReturnType<typeof createClient>;

/** Crée une séance (blocs + exercices) à partir d'un contenu JSON. Renvoie l'id de la séance. */
export async function insertContent(supabase: DB, userId: string, createdBy: string, date: string, c: SessionContent, ids: Map<string, string>) {
  const { data: s, error } = await supabase
    .from("workout_sessions")
    .insert({ user_id: userId, created_by: createdBy, title: c.title, date, sport: c.sport ?? null, duration_min: c.duration_min ?? null, status: "prevue", notes: c.notes ?? null })
    .select("id")
    .single();
  if (error || !s) return null;
  const blockIds: string[] = [];
  for (const [i, b] of c.blocks.entries()) {
    const { data: nb } = await supabase.from("session_blocks").insert({ session_id: s.id, position: i, ...b }).select("id").single();
    blockIds.push(nb?.id ?? "");
  }
  if (c.exercises.length) {
    await supabase.from("session_exercises").insert(
      c.exercises.map((e, i) => {
        const id = e.exercise_id ?? ids.get(e.name.toLowerCase()) ?? null;
        return {
          session_id: s.id,
          exercise_id: id,
          custom_name: id ? null : e.name,
          position: i,
          sets: e.sets ?? null,
          reps: e.reps ?? null,
          load: e.load ?? null,
          rest_sec: e.rest_sec ?? null,
          notes: e.notes ?? null,
          quality: e.quality ?? null,
          intensity_type: e.intensity_type ?? null,
          intensity_value: e.intensity_value ?? null,
          tempo: e.tempo ?? null,
          block_id: e.block != null ? blockIds[e.block] || null : null,
        };
      })
    );
  }
  return s.id as string;
}

/** Nom d'exercice → id du catalogue (pour relier les programmes Arrow). */
export async function catalogueIds(supabase: DB) {
  const { data } = await supabase.from("exercises").select("id, name");
  return new Map(((data ?? []) as { id: string; name: string }[]).map((e) => [e.name.toLowerCase(), e.id]));
}


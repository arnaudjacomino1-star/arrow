import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Export RGPD : toutes les données de la personne connectée, en un fichier JSON.
const BY_USER: [string, string][] = [
  ["profiles", "id"],
  ["athlete_health", "user_id"],
  ["body_measurements", "user_id"],
  ["sleep_logs", "user_id"],
  ["nutrition_profiles", "user_id"],
  ["food_logs", "user_id"],
  ["workout_sessions", "user_id"],
  ["performance_tests", "user_id"],
  ["health_daily", "user_id"],
  ["health_imports", "user_id"],
  ["wellness_logs", "user_id"],
  ["injuries", "user_id"],
  ["exercise_videos", "user_id"],
  ["tennis_matches", "user_id"],
  ["coach_athletes", "athlete_id"],
  ["attendance", "athlete_id"],
  ["session_comments", "author_id"],
  ["messages", "sender_id"],
  ["notifications", "user_id"],
];

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non connecté" }, { status: 401 });

  const out: Record<string, unknown> = { exporte_le: new Date().toISOString(), email: user.email };
  for (const [table, col] of BY_USER) {
    const { data, error } = await supabase.from(table).select("*").eq(col, user.id);
    if (!error) out[table] = data;
  }
  const sessions = (out.workout_sessions as { id: string }[] | undefined) ?? [];
  if (sessions.length) {
    const ids = sessions.map((s) => s.id);
    const { data: ex } = await supabase.from("session_exercises").select("*").in("session_id", ids);
    const { data: bl } = await supabase.from("session_blocks").select("*").in("session_id", ids);
    out.session_exercises = ex ?? [];
    out.session_blocks = bl ?? [];
  }
  const { data: notes } = await supabase.from("coach_notes").select("*").eq("athlete_id", user.id).eq("visible_to_athlete", true);
  out.coach_notes = notes ?? [];

  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="arrow-mes-donnees-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { benchmark, parseScore } from "@/lib/benchmarks";
import { HYROX_SEGMENTS, parseTime } from "@/lib/hyrox";
import { MATCH_STATS } from "@/lib/tennis";
import { num, str, today } from "@/lib/utils";

const back = (fd: FormData, def: string) => {
  const b = String(fd.get("back") ?? def);
  return b.startsWith("/") ? b : def;
};

// ---------- Tennis ----------
export async function addMatch(formData: FormData) {
  const { supabase, user } = await requireUser();
  const stats: Record<string, number> = {};
  for (const s of MATCH_STATS) {
    const v = num(formData.get(`stat_${s.key}`));
    if (v != null) stats[s.key] = v;
  }
  const { error } = await supabase.from("tennis_matches").insert({
    user_id: str(formData.get("user_id")) ?? user.id,
    date: str(formData.get("date")) ?? today(),
    tournament: str(formData.get("tournament")),
    round: str(formData.get("round")),
    match_type: str(formData.get("match_type")) ?? "simple",
    surface: str(formData.get("surface")),
    opponent: str(formData.get("opponent")),
    opponent_ranking: str(formData.get("opponent_ranking")),
    my_ranking: str(formData.get("my_ranking")),
    won: formData.get("won") === "oui",
    score: str(formData.get("score")),
    duration_min: num(formData.get("duration_min")),
    stats,
    notes: str(formData.get("notes")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/sports/tennis");
  redirect(back(formData, "/sports/tennis"));
}

export async function deleteMatch(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("tennis_matches").delete().eq("id", String(formData.get("id")));
  revalidatePath("/sports/tennis");
  redirect(back(formData, "/sports/tennis"));
}

export async function setRanking(formData: FormData) {
  const { supabase, user } = await requireUser();
  await supabase.from("profiles").update({ tennis_ranking: str(formData.get("ranking")) }).eq("id", user.id);
  revalidatePath("/sports/tennis");
}

// ---------- Hyrox ----------
export async function addHyrox(formData: FormData) {
  const { supabase, user } = await requireUser();
  const splits: Record<string, number> = {};
  for (const s of HYROX_SEGMENTS) {
    const v = parseTime(String(formData.get(s.key) ?? ""));
    if (v != null) splits[s.key] = v;
  }
  const typed = parseTime(String(formData.get("total") ?? ""));
  const total = typed ?? Object.values(splits).reduce((a, b) => a + b, 0);
  const b = back(formData, "/sports/hyrox");
  if (!total) redirect(`${b}${b.includes("?") ? "&" : "?"}erreur=${encodeURIComponent("Entre au moins le temps total ou quelques segments (format 4:45).")}`);
  const { error } = await supabase.from("hyrox_sims").insert({
    user_id: str(formData.get("user_id")) ?? user.id,
    date: str(formData.get("date")) ?? today(),
    category: str(formData.get("category")),
    kind: str(formData.get("kind")) ?? "simulation",
    splits,
    total_sec: total,
    notes: str(formData.get("notes")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/sports/hyrox");
  redirect(b);
}

export async function deleteHyrox(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("hyrox_sims").delete().eq("id", String(formData.get("id")));
  revalidatePath("/sports/hyrox");
  redirect(back(formData, "/sports/hyrox"));
}

// ---------- WODs ----------
export async function logWod(formData: FormData) {
  const { supabase } = await requireUser();
  const slug = String(formData.get("wod"));
  const b = benchmark(slug);
  if (!b) throw new Error("WOD inconnu");
  const raw = String(formData.get("score") ?? "");
  const value = parseScore(b.type, raw);
  if (value == null) redirect(`/sports/wods/${slug}?erreur=${encodeURIComponent(b.type === "time" ? "Écris le temps comme 4:35" : b.type === "reps" ? "Écris par exemple 18 tours + 7, ou 240" : "Écris la charge en kg")}`);
  const { error } = await supabase.from("wod_scores").insert({
    wod: slug,
    date: str(formData.get("date")) ?? today(),
    value,
    score_text: raw.trim() + (b.type === "load" && !/kg/i.test(raw) ? " kg" : ""),
    rx: formData.get("rx") === "on",
    notes: str(formData.get("notes")),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/sports/wods/${slug}`);
  redirect(`/sports/wods/${slug}?ok=1`);
}

export async function deleteWodScore(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("wod_scores").delete().eq("id", String(formData.get("id")));
  const slug = String(formData.get("wod"));
  revalidatePath(`/sports/wods/${slug}`);
  redirect(`/sports/wods/${slug}`);
}

/** Crée une séance avec ce WOD en bloc (chrono prêt à lancer). */
export async function scheduleWod(formData: FormData) {
  const { supabase, user } = await requireUser();
  const b = benchmark(String(formData.get("wod")));
  if (!b) throw new Error("WOD inconnu");
  const { data: s, error } = await supabase
    .from("workout_sessions")
    .insert({ user_id: user.id, created_by: user.id, title: `WOD ${b.name}`, date: str(formData.get("date")) ?? today(), sport: "crossfit", status: "prevue" })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await supabase.from("session_blocks").insert({
    session_id: s.id,
    position: 0,
    name: b.name,
    format: b.format === "series" ? "series" : b.format,
    duration_sec: b.duration_sec ?? null,
    cap_sec: b.cap_sec ?? null,
    interval_sec: b.format === "emom" ? 60 : null,
    description: `${b.rx}${b.scaled ? `\nScaled : ${b.scaled}` : ""}`,
  });
  redirect(`/seances/${s.id}`);
}

// ---------- Club ----------
export async function createClub(formData: FormData) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("clubs").insert({ name: str(formData.get("name")) ?? "Mon club", city: str(formData.get("city")) });
  if (error) throw new Error(error.message);
  revalidatePath("/club");
  redirect("/club");
}

export async function joinClub(formData: FormData) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("join_club", { p_code: String(formData.get("code") ?? "") });
  if (error) redirect(`/club?erreur=${encodeURIComponent(error.message.includes("inconnu") ? "Code club inconnu" : error.message)}`);
  revalidatePath("/club");
  redirect(`/club?ok=${encodeURIComponent(`Bienvenue dans ${data} !`)}`);
}

export async function leaveClub(formData: FormData) {
  const { supabase, user } = await requireUser();
  await supabase.from("club_members").delete().eq("club_id", String(formData.get("club_id"))).eq("user_id", user.id);
  revalidatePath("/club");
  redirect("/club");
}

export async function setClubRole(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase
    .from("club_members")
    .update({ club_role: String(formData.get("club_role")) })
    .eq("club_id", String(formData.get("club_id")))
    .eq("user_id", String(formData.get("user_id")));
  revalidatePath("/club");
}

export async function removeClubMember(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("club_members").delete().eq("club_id", String(formData.get("club_id"))).eq("user_id", String(formData.get("user_id")));
  revalidatePath("/club");
}

export async function clubFollow(formData: FormData) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("club_follow", { p_club: String(formData.get("club_id")), p_athlete: String(formData.get("user_id")) });
  if (error) redirect(`/club?erreur=${encodeURIComponent(error.message)}`);
  revalidatePath("/club");
  revalidatePath("/athletes");
  redirect("/club?ok=" + encodeURIComponent("Athlète ajouté à ton suivi."));
}

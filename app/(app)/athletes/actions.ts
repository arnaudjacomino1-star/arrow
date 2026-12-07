"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaff, requireUser } from "@/lib/auth";
import { num, str, today } from "@/lib/utils";

const enc = encodeURIComponent;

// ---------- Liens coach ↔ athlète ----------
export async function addAthleteByEmail(formData: FormData) {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.rpc("add_athlete_by_email", { athlete_email: String(formData.get("email") ?? "") });
  if (error) redirect(`/athletes?erreur=${enc(error.message)}`);
  revalidatePath("/athletes");
  redirect(`/athletes?ok=${enc(`${data} ajouté à ton suivi`)}`);
}

export async function removeAthlete(formData: FormData) {
  const { supabase, user } = await requireStaff();
  await supabase.from("coach_athletes").delete().eq("coach_id", user.id).eq("athlete_id", String(formData.get("athlete_id")));
  revalidatePath("/athletes");
  redirect("/athletes");
}

export async function joinCoach(formData: FormData) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("join_coach", { code: String(formData.get("code") ?? "") });
  if (error) redirect(`/profil?erreur=${enc(error.message)}`);
  revalidatePath("/profil");
  redirect(`/profil?ok=${enc(`Tu es maintenant suivi par ${data}`)}`);
}

export async function leaveCoach(formData: FormData) {
  const { supabase, user } = await requireUser();
  await supabase.from("coach_athletes").delete().eq("athlete_id", user.id).eq("coach_id", String(formData.get("coach_id")));
  revalidatePath("/profil");
}

// ---------- Programmer une séance pour un athlète ----------
export async function programSession(formData: FormData) {
  const { supabase, user } = await requireStaff();
  const { data, error } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: String(formData.get("athlete_id")),
      created_by: user.id,
      title: str(formData.get("title")) ?? "Séance",
      date: str(formData.get("date")) ?? today(),
      sport: str(formData.get("sport")),
      duration_min: num(formData.get("duration_min")),
      status: "prevue",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  redirect(`/seances/${data.id}`);
}

// ---------- Groupes ----------
export async function createGroup(formData: FormData) {
  const { supabase, user } = await requireStaff();
  const { data, error } = await supabase
    .from("training_groups")
    .insert({ coach_id: user.id, name: str(formData.get("name")) ?? "Groupe", sport: str(formData.get("sport")), description: str(formData.get("description")) })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  redirect(`/athletes/groupes/${data.id}`);
}

export async function deleteGroup(formData: FormData) {
  const { supabase } = await requireStaff();
  await supabase.from("training_groups").delete().eq("id", String(formData.get("group_id")));
  revalidatePath("/athletes");
  redirect("/athletes");
}

export async function addMember(formData: FormData) {
  const { supabase } = await requireStaff();
  const groupId = String(formData.get("group_id"));
  const ids = formData.getAll("athlete_id").map(String).filter(Boolean);
  if (ids.length) {
    const { error } = await supabase
      .from("group_members")
      .upsert(ids.map((athlete_id) => ({ group_id: groupId, athlete_id })), { ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  revalidatePath(`/athletes/groupes/${groupId}`);
}

export async function removeMember(formData: FormData) {
  const { supabase } = await requireStaff();
  const groupId = String(formData.get("group_id"));
  await supabase.from("group_members").delete().eq("group_id", groupId).eq("athlete_id", String(formData.get("athlete_id")));
  revalidatePath(`/athletes/groupes/${groupId}`);
}

// ---------- Séances collectives & présences ----------
export async function createGroupSession(formData: FormData) {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase
    .from("group_sessions")
    .insert({
      group_id: String(formData.get("group_id")),
      title: str(formData.get("title")) ?? "Séance collective",
      date: str(formData.get("date")) ?? today(),
      start_time: str(formData.get("start_time")),
      plan: str(formData.get("plan")),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  redirect(`/athletes/groupes/seance/${data.id}`);
}

export async function saveAttendance(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = String(formData.get("group_session_id"));
  const athletes = formData.getAll("athlete").map(String);

  const { error: e1 } = await supabase
    .from("group_sessions")
    .update({
      title: str(formData.get("title")) ?? "Séance collective",
      date: str(formData.get("date")) ?? today(),
      start_time: str(formData.get("start_time")),
      plan: str(formData.get("plan")),
      coach_notes: str(formData.get("coach_notes")),
    })
    .eq("id", id);
  if (e1) throw new Error(e1.message);

  const roster = formData.getAll("roster").map(String);
  if (roster.length) {
    const rrows = roster.map((r) => ({
      group_session_id: id,
      roster_id: r,
      status: str(formData.get(`status_r_${r}`)) ?? "present",
      comment: str(formData.get(`comment_r_${r}`)),
    }));
    const { error: e3 } = await supabase.from("roster_attendance").upsert(rrows);
    if (e3) throw new Error(e3.message);
  }

  if (athletes.length) {
    const rows = athletes.map((a) => ({
      group_session_id: id,
      athlete_id: a,
      status: str(formData.get(`status_${a}`)) ?? "present",
      comment: str(formData.get(`comment_${a}`)),
    }));
    const { error: e2 } = await supabase.from("attendance").upsert(rows);
    if (e2) throw new Error(e2.message);
  }
  revalidatePath(`/athletes/groupes/seance/${id}`);
  redirect(`/athletes/groupes/seance/${id}?ok=1`);
}

export async function deleteGroupSession(formData: FormData) {
  const { supabase } = await requireStaff();
  const groupId = String(formData.get("group_id"));
  await supabase.from("group_sessions").delete().eq("id", String(formData.get("group_session_id")));
  redirect(`/athletes/groupes/${groupId}`);
}

// ---------- Liens gérés par l'admin ----------
export async function adminLink(formData: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("coach_athletes").insert({
    coach_id: String(formData.get("coach_id")),
    athlete_id: String(formData.get("athlete_id")),
  });
  if (error && !error.message.includes("duplicate")) redirect(`/admin?erreur=${enc(error.message)}`);
  revalidatePath("/admin");
}

export async function adminUnlink(formData: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("coach_athletes").delete().eq("coach_id", String(formData.get("coach_id"))).eq("athlete_id", String(formData.get("athlete_id")));
  revalidatePath("/admin");
}

// ---------- Élèves sans compte ----------
export async function createRosterMember(formData: FormData) {
  const { supabase, user } = await requireStaff();
  const groupId = str(formData.get("group_id"));
  const { data, error } = await supabase
    .from("roster_members")
    .insert({
      coach_id: user.id,
      full_name: str(formData.get("full_name")) ?? "Élève",
      level: str(formData.get("level")),
      birth_year: num(formData.get("birth_year")),
      parent_contact: str(formData.get("parent_contact")),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  if (groupId) {
    const { error: e2 } = await supabase.from("group_roster").insert({ group_id: groupId, roster_id: data.id });
    if (e2) throw new Error(e2.message);
    revalidatePath(`/athletes/groupes/${groupId}`);
  }
  revalidatePath("/athletes");
}

export async function addRosterToGroup(formData: FormData) {
  const { supabase } = await requireStaff();
  const groupId = String(formData.get("group_id"));
  const ids = formData.getAll("roster_id").map(String).filter(Boolean);
  if (ids.length) {
    const { error } = await supabase.from("group_roster").upsert(ids.map((roster_id) => ({ group_id: groupId, roster_id })), { ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  revalidatePath(`/athletes/groupes/${groupId}`);
}

export async function removeRosterFromGroup(formData: FormData) {
  const { supabase } = await requireStaff();
  const groupId = String(formData.get("group_id"));
  await supabase.from("group_roster").delete().eq("group_id", groupId).eq("roster_id", String(formData.get("roster_id")));
  revalidatePath(`/athletes/groupes/${groupId}`);
}

export async function updateRosterMember(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = String(formData.get("roster_id"));
  const { error } = await supabase
    .from("roster_members")
    .update({
      full_name: str(formData.get("full_name")) ?? "Élève",
      level: str(formData.get("level")),
      birth_year: num(formData.get("birth_year")),
      parent_contact: str(formData.get("parent_contact")),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/athletes/eleves/${id}`);
}

export async function deleteRosterMember(formData: FormData) {
  const { supabase } = await requireStaff();
  await supabase.from("roster_members").delete().eq("id", String(formData.get("roster_id")));
  revalidatePath("/athletes");
  redirect("/athletes");
}

/** L'élève a créé son compte : on transfère groupes, présences et notes vers son compte. */
export async function linkRosterToAccount(formData: FormData) {
  const { supabase } = await requireStaff();
  const rosterId = String(formData.get("roster_id"));
  const athleteId = String(formData.get("athlete_id"));

  const { data: groups } = await supabase.from("group_roster").select("group_id").eq("roster_id", rosterId);
  if (groups?.length) {
    const { error } = await supabase
      .from("group_members")
      .upsert(groups.map((g: { group_id: string }) => ({ group_id: g.group_id, athlete_id: athleteId })), { ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  const { data: att } = await supabase.from("roster_attendance").select("*").eq("roster_id", rosterId);
  if (att?.length) {
    const { error } = await supabase.from("attendance").upsert(
      att.map((a: { group_session_id: string; status: string; comment: string | null }) => ({
        group_session_id: a.group_session_id,
        athlete_id: athleteId,
        status: a.status,
        comment: a.comment,
      }))
    );
    if (error) throw new Error(error.message);
  }
  await supabase.from("coach_notes").update({ athlete_id: athleteId, roster_id: null }).eq("roster_id", rosterId);
  await supabase.from("roster_members").delete().eq("id", rosterId);
  revalidatePath("/athletes");
  redirect(`/athletes/${athleteId}`);
}

// ---------- Notes du coach ----------
export async function addCoachNote(formData: FormData) {
  const { supabase, user } = await requireStaff();
  const athleteId = str(formData.get("athlete_id"));
  const rosterId = str(formData.get("roster_id"));
  const body = str(formData.get("body"));
  if (!body) return;
  const { error } = await supabase.from("coach_notes").insert({
    coach_id: user.id,
    athlete_id: athleteId,
    roster_id: rosterId,
    body,
    visible_to_athlete: !!athleteId && formData.get("visible") === "on",
  });
  if (error) throw new Error(error.message);
  revalidatePath(athleteId ? `/athletes/${athleteId}` : `/athletes/eleves/${rosterId}`);
}

export async function deleteCoachNote(formData: FormData) {
  const { supabase } = await requireStaff();
  await supabase.from("coach_notes").delete().eq("id", String(formData.get("id")));
  revalidatePath(String(formData.get("back") ?? "/athletes"));
}

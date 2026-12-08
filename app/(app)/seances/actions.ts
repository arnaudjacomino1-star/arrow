"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { SetLog } from "@/lib/types";
import { num, str, today } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { applyAutoProgression } from "@/lib/autoprogress";
import { bestE1rm } from "@/lib/progression";

/** "12" (minutes) ou "12:30" → secondes. */
function minToSec(v: FormDataEntryValue | null): number | null {
  const t = String(v ?? "").trim().replace(",", ".");
  if (!t) return null;
  if (t.includes(":")) {
    const [m, sec] = t.split(":").map(Number);
    return Number.isFinite(m) && Number.isFinite(sec) ? Math.round(m * 60 + sec) : null;
  }
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 60) : null;
}

function prescription(formData: FormData) {
  const type = str(formData.get("intensity_type"));
  return {
    quality: str(formData.get("quality")),
    intensity_type: type,
    intensity_value: type ? num(formData.get("intensity_value")) : null,
    tempo: str(formData.get("tempo")),
    block_id: str(formData.get("block_id")),
  };
}

/** Copie blocs + exercices d'une séance vers une autre (dupliquer / envoyer). */
async function copySessionContent(supabase: ReturnType<typeof createClient>, fromId: string, toId: string) {
  const { data: blocks } = await supabase.from("session_blocks").select("*").eq("session_id", fromId).order("position");
  const map = new Map<string, string>();
  for (const b of (blocks ?? []) as Record<string, unknown>[]) {
    const { data: nb } = await supabase
      .from("session_blocks")
      .insert({
        session_id: toId,
        position: b.position,
        name: b.name,
        format: b.format,
        duration_sec: b.duration_sec,
        interval_sec: b.interval_sec,
        work_sec: b.work_sec,
        rest_sec: b.rest_sec,
        rounds: b.rounds,
        cap_sec: b.cap_sec,
        description: b.description,
      })
      .select("id")
      .single();
    if (nb) map.set(String(b.id), nb.id);
  }
  const { data: exs } = await supabase.from("session_exercises").select("*").eq("session_id", fromId).order("position");
  if (exs?.length) {
    await supabase.from("session_exercises").insert(
      exs.map((e: Record<string, unknown>) => ({
        session_id: toId,
        exercise_id: e.exercise_id,
        custom_name: e.custom_name,
        position: e.position,
        sets: e.sets,
        reps: e.reps,
        load: e.load,
        rest_sec: e.rest_sec,
        notes: e.notes,
        quality: e.quality,
        intensity_type: e.intensity_type,
        intensity_value: e.intensity_value,
        tempo: e.tempo,
        block_id: e.block_id ? map.get(String(e.block_id)) ?? null : null,
      }))
    );
  }
}

export async function createSession(formData: FormData) {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: user.id,
      title: str(formData.get("title")) ?? "Séance",
      date: str(formData.get("date")) ?? today(),
      sport: str(formData.get("sport")),
      duration_min: num(formData.get("duration_min")),
      status: str(formData.get("status")) ?? "prevue",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/seances");
  redirect(`/seances/${data.id}`);
}

export async function updateSession(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  const { data: before } = await supabase.from("workout_sessions").select("status").eq("id", id).single();
  const { error } = await supabase
    .from("workout_sessions")
    .update({
      title: str(formData.get("title")) ?? "Séance",
      date: str(formData.get("date")) ?? today(),
      sport: str(formData.get("sport")),
      duration_min: num(formData.get("duration_min")),
      rpe: num(formData.get("rpe")),
      status: str(formData.get("status")) ?? "prevue",
      notes: str(formData.get("notes")),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  // Séance qui vient de passer en « faite » : progression automatique des charges
  if (before?.status !== "faite" && formData.get("status") === "faite") {
    const ups = await applyAutoProgression(supabase, id);
    if (ups.length) {
      const note = `↗ Progression auto pour la prochaine séance : ${ups.join(", ")}`;
      const cur = str(formData.get("notes"));
      await supabase.from("workout_sessions").update({ notes: cur ? `${cur}\n${note}` : note }).eq("id", id);
    }
  }
  revalidatePath(`/seances/${id}`);
  revalidatePath("/seances");
}

export async function deleteSession(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id"));
  const { data: s } = await supabase.from("workout_sessions").select("user_id").eq("id", id).single();
  const { error } = await supabase.from("workout_sessions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/seances");
  redirect(s && s.user_id !== user.id ? `/athletes/${s.user_id}` : "/seances");
}

export async function duplicateSession(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id"));
  const date = str(formData.get("date")) ?? today();
  const { data: s } = await supabase.from("workout_sessions").select("*").eq("id", id).single();
  if (!s) throw new Error("Séance introuvable");
  const { data: created, error } = await supabase
    .from("workout_sessions")
    .insert({ user_id: s.user_id, created_by: user.id, title: s.title, date, sport: s.sport, duration_min: s.duration_min, status: "prevue" })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await copySessionContent(supabase, id, created.id);
  revalidatePath("/seances");
  redirect(`/seances/${created.id}`);
}

export async function addSessionExercise(formData: FormData) {
  const { supabase } = await requireUser();
  const sessionId = String(formData.get("session_id"));
  const exerciseId = str(formData.get("exercise_id"));
  const customName = str(formData.get("custom_name"));
  if (!exerciseId && !customName) throw new Error("Choisis un exercice du catalogue ou saisis un nom.");

  const { count } = await supabase.from("session_exercises").select("id", { count: "exact", head: true }).eq("session_id", sessionId);
  const { error } = await supabase.from("session_exercises").insert({
    session_id: sessionId,
    exercise_id: exerciseId,
    custom_name: exerciseId ? null : customName,
    position: count ?? 0,
    sets: num(formData.get("sets")),
    reps: str(formData.get("reps")),
    load: str(formData.get("load")),
    rest_sec: num(formData.get("rest_sec")),
    notes: str(formData.get("notes")),
    ...prescription(formData),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/seances/${sessionId}`);
}

export async function updateSessionExercise(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  const sessionId = String(formData.get("session_id"));
  const { error } = await supabase
    .from("session_exercises")
    .update({
      sets: num(formData.get("sets")),
      reps: str(formData.get("reps")),
      load: str(formData.get("load")),
      rest_sec: num(formData.get("rest_sec")),
      notes: str(formData.get("notes")),
      ...prescription(formData),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/seances/${sessionId}`);
}

export async function toggleExerciseDone(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  const sessionId = String(formData.get("session_id"));
  const done = formData.get("done") === "true";
  await supabase.from("session_exercises").update({ done: !done }).eq("id", id);
  revalidatePath(`/seances/${sessionId}`);
}

// Séries réellement faites (prévu vs fait). Appelée depuis le suivi série par série.
export async function saveSetLogs(id: string, sessionId: string, logs: SetLog[]) {
  const { supabase } = await requireUser();
  const clean = (Array.isArray(logs) ? logs : []).slice(0, 50).map((l) => ({
    reps: String(l?.reps ?? "").slice(0, 20),
    load: String(l?.load ?? "").slice(0, 20),
    rpe: String(l?.rpe ?? "").slice(0, 4),
    done: Boolean(l?.done),
  }));
  const done = clean.length > 0 && clean.every((l) => l.done);
  const { error } = await supabase.from("session_exercises").update({ set_logs: clean, done }).eq("id", id);
  if (error) throw new Error(error.message);
  await maybeE1rmPR(supabase, id, clean).catch(() => {});
  revalidatePath(`/seances/${sessionId}`);
}

/** Si une série cochée bat le meilleur 1RM estimé de l'exercice → PR dans le fil des amis. */
async function maybeE1rmPR(supabase: ReturnType<typeof createClient>, seId: string, logs: SetLog[]) {
  const now = bestE1rm(logs);
  if (!now || now < 20) return;
  const { data: se } = await supabase
    .from("session_exercises")
    .select("exercise_id, exercises(name), workout_sessions!inner(user_id, sport, date)")
    .eq("id", seId)
    .single();
  const row = se as unknown as { exercise_id: string | null; exercises: { name: string } | null; workout_sessions: { user_id: string; sport: string | null; date: string } } | null;
  if (!row?.exercise_id || !row.exercises) return;
  const { user_id: uid, sport } = row.workout_sessions;
  const { data: me } = await supabase.auth.getUser();
  if (me.user?.id !== uid) return; // seulement quand c'est l'athlète lui-même qui coche
  const { data: prof } = await supabase.from("profiles").select("share_prs").eq("id", uid).single();
  if (prof && prof.share_prs === false) return;
  const { data: hist } = await supabase
    .from("session_exercises")
    .select("set_logs, workout_sessions!inner(user_id)")
    .eq("exercise_id", row.exercise_id)
    .eq("workout_sessions.user_id", uid)
    .neq("id", seId);
  const prev = ((hist ?? []) as { set_logs: SetLog[] | null }[]).map((h) => bestE1rm(h.set_logs)).filter((v): v is number => v != null);
  if (!prev.length) return; // première fois : pas encore un « record battu »
  const before = Math.max(...prev);
  if (now <= before + 0.5) return;
  const value = Math.round(now * 2) / 2;
  await supabase.from("activities").upsert(
    { user_id: uid, kind: "pr_e1rm", sport, label: row.exercises.name, value, prev: Math.round(before * 2) / 2, ref_id: `e1rm:${seId}` },
    { onConflict: "ref_id" }
  );
}

export async function removeSessionExercise(formData: FormData) {
  const { supabase } = await requireUser();
  const sessionId = String(formData.get("session_id"));
  await supabase.from("session_exercises").delete().eq("id", String(formData.get("id")));
  revalidatePath(`/seances/${sessionId}`);
}

// ---------- Blocs (AMRAP, EMOM, Tabata, For Time…) ----------
function blockFields(formData: FormData) {
  return {
    name: str(formData.get("name")),
    format: str(formData.get("format")) ?? "series",
    duration_sec: minToSec(formData.get("duration_min")),
    interval_sec: num(formData.get("interval_sec")),
    work_sec: num(formData.get("work_sec")),
    rest_sec: num(formData.get("rest_sec")),
    rounds: num(formData.get("rounds")),
    cap_sec: minToSec(formData.get("cap_min")),
    description: str(formData.get("description")),
  };
}

export async function addBlock(formData: FormData) {
  const { supabase } = await requireUser();
  const sessionId = String(formData.get("session_id"));
  const { count } = await supabase.from("session_blocks").select("id", { count: "exact", head: true }).eq("session_id", sessionId);
  const fields = blockFields(formData);
  const { error } = await supabase
    .from("session_blocks")
    .insert({ session_id: sessionId, position: count ?? 0, ...fields, name: fields.name ?? String.fromCharCode(65 + (count ?? 0)) });
  if (error) throw new Error(error.message);
  revalidatePath(`/seances/${sessionId}`);
}

export async function updateBlock(formData: FormData) {
  const { supabase } = await requireUser();
  const sessionId = String(formData.get("session_id"));
  const { error } = await supabase.from("session_blocks").update(blockFields(formData)).eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath(`/seances/${sessionId}`);
}

export async function deleteBlock(formData: FormData) {
  const { supabase } = await requireUser();
  const sessionId = String(formData.get("session_id"));
  await supabase.from("session_blocks").delete().eq("id", String(formData.get("id")));
  revalidatePath(`/seances/${sessionId}`);
}

export async function saveBlockScore(blockId: string, sessionId: string, score: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("session_blocks").update({ score: score.trim().slice(0, 80) || null }).eq("id", blockId);
  if (error) throw new Error(error.message);
  revalidatePath(`/seances/${sessionId}`);
}

export async function saveBlockScoreForm(formData: FormData) {
  await saveBlockScore(String(formData.get("id")), String(formData.get("session_id")), String(formData.get("score") ?? ""));
}

// ---------- Retours (commentaires) ----------
export async function addComment(formData: FormData) {
  const { supabase, user } = await requireUser();
  const sessionId = String(formData.get("session_id"));
  const body = str(formData.get("body"));
  if (!body) return;
  const { error } = await supabase.from("session_comments").insert({ session_id: sessionId, author_id: user.id, body });
  if (error) throw new Error(error.message);
  revalidatePath(`/seances/${sessionId}`);
}

export async function deleteComment(formData: FormData) {
  const { supabase } = await requireUser();
  const sessionId = String(formData.get("session_id"));
  await supabase.from("session_comments").delete().eq("id", String(formData.get("id")));
  revalidatePath(`/seances/${sessionId}`);
}

// ---------- Envoyer une séance à des athlètes / un groupe (coach) ----------
export async function sendSessionTo(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("session_id"));
  const date = str(formData.get("date")) ?? today();
  const targets = new Set(formData.getAll("athlete_id").map(String).filter(Boolean));
  const groupIds = formData.getAll("group_id").map(String).filter(Boolean);
  if (groupIds.length) {
    const { data: mem } = await supabase.from("group_members").select("athlete_id").in("group_id", groupIds);
    (mem ?? []).forEach((m: { athlete_id: string }) => targets.add(m.athlete_id));
  }
  if (!targets.size) redirect(`/seances/${id}?envoye=0`);

  const { data: s } = await supabase.from("workout_sessions").select("*").eq("id", id).single();
  if (!s) throw new Error("Séance introuvable");
  let sent = 0;
  for (const athleteId of Array.from(targets)) {
    const { data: created, error } = await supabase
      .from("workout_sessions")
      .insert({ user_id: athleteId, created_by: user.id, title: s.title, date, sport: s.sport, duration_min: s.duration_min, status: "prevue", notes: null })
      .select("id")
      .single();
    if (error || !created) continue;
    await copySessionContent(supabase, id, created.id);
    sent++;
  }
  revalidatePath("/athletes");
  redirect(`/seances/${id}?envoye=${sent}`);
}

/** Allège une séance prévue : moins de séries et intensité plus basse. */
export async function lightenSession(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  const strong = formData.get("level") === "fort";
  const reason = str(formData.get("reason")) ?? "forme du jour";
  const k = strong ? 0.5 : 0.67;
  const kgK = strong ? 0.85 : 0.9;
  const round25 = (v: number) => Math.round(v / 2.5) * 2.5;
  const { data: exs } = await supabase.from("session_exercises").select("id, sets, load, intensity_type, intensity_value").eq("session_id", id);
  for (const e of (exs ?? []) as { id: string; sets: number | null; load: string | null; intensity_type: string | null; intensity_value: number | null }[]) {
    const upd: Record<string, unknown> = {};
    if (e.sets && e.sets > 1) upd.sets = Math.max(1, Math.round(e.sets * k));
    const v = e.intensity_value != null ? Number(e.intensity_value) : null;
    if (v != null) {
      if (e.intensity_type === "rpe") upd.intensity_value = Math.max(5, v - (strong ? 2 : 1));
      else if (e.intensity_type === "rir") upd.intensity_value = v + (strong ? 2 : 1);
      else if (e.intensity_type === "pct") upd.intensity_value = Math.max(40, v - (strong ? 15 : 10));
      else if (e.intensity_type === "kg") upd.intensity_value = round25(v * kgK);
      else if (e.intensity_type === "vma") upd.intensity_value = Math.max(60, v - (strong ? 10 : 5));
    }
    const m = e.load?.match(/^(\d+(?:[.,]\d+)?)\s*kg/i);
    if (m) upd.load = `${String(round25(Number(m[1].replace(",", ".")) * kgK)).replace(".", ",")} kg`;
    if (Object.keys(upd).length) await supabase.from("session_exercises").update(upd).eq("id", e.id);
  }
  const { data: bl } = await supabase.from("session_blocks").select("id, rounds, duration_sec").eq("session_id", id);
  for (const b of (bl ?? []) as { id: string; rounds: number | null; duration_sec: number | null }[]) {
    const upd: Record<string, unknown> = {};
    if (b.rounds && b.rounds > 1) upd.rounds = Math.max(1, Math.round(b.rounds * k));
    if (b.duration_sec) upd.duration_sec = Math.round((b.duration_sec * (strong ? 0.6 : 0.75)) / 60) * 60;
    if (Object.keys(upd).length) await supabase.from("session_blocks").update(upd).eq("id", b.id);
  }
  const { data: s } = await supabase.from("workout_sessions").select("notes").eq("id", id).single();
  const tag = `[Allégée ${strong ? "−50 %" : "−33 %"} : ${reason}]`;
  await supabase.from("workout_sessions").update({ notes: s?.notes ? `${tag}\n${s.notes}` : tag }).eq("id", id);
  revalidatePath(`/seances/${id}`);
  redirect(`/seances/${id}?allegee=1`);
}

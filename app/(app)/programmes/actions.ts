"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { builtin, progress, type ProgramContent, type SessionContent } from "@/lib/programs";
import type { createClient } from "@/lib/supabase/server";
import { addDays, num, str, today } from "@/lib/utils";

type DB = ReturnType<typeof createClient>;

/** Photo d'une séance (blocs + exercices) en JSON. */
async function snapshot(supabase: DB, sessionId: string): Promise<SessionContent | null> {
  const { data: s } = await supabase.from("workout_sessions").select("*").eq("id", sessionId).maybeSingle();
  if (!s) return null;
  const { data: bl } = await supabase.from("session_blocks").select("*").eq("session_id", sessionId).order("position");
  const { data: ex } = await supabase.from("session_exercises").select("*, exercises(name)").eq("session_id", sessionId).order("position");
  const blocks = (bl ?? []) as Record<string, unknown>[];
  return {
    title: s.title,
    sport: s.sport,
    duration_min: s.duration_min,
    notes: null,
    blocks: blocks.map((b) => ({
      name: b.name as string | null,
      format: b.format as string,
      duration_sec: b.duration_sec as number | null,
      interval_sec: b.interval_sec as number | null,
      work_sec: b.work_sec as number | null,
      rest_sec: b.rest_sec as number | null,
      rounds: b.rounds as number | null,
      cap_sec: b.cap_sec as number | null,
      description: b.description as string | null,
    })),
    exercises: ((ex ?? []) as Record<string, unknown>[]).map((e) => {
      const bi = e.block_id ? blocks.findIndex((b) => b.id === e.block_id) : -1;
      return {
        name: ((e.exercises as { name: string } | null)?.name ?? (e.custom_name as string)) || "Exercice",
        exercise_id: e.exercise_id as string | null,
        block: bi >= 0 ? bi : null,
        sets: e.sets as number | null,
        reps: e.reps as string | null,
        load: e.load as string | null,
        rest_sec: e.rest_sec as number | null,
        notes: e.notes as string | null,
        quality: e.quality as string | null,
        intensity_type: e.intensity_type as string | null,
        intensity_value: e.intensity_value as number | null,
        tempo: e.tempo as string | null,
      };
    }),
  };
}

/** Crée une vraie séance (calendrier) à partir d'un contenu JSON. */
async function insertContent(supabase: DB, userId: string, createdBy: string, date: string, c: SessionContent, ids: Map<string, string>) {
  const { data: s, error } = await supabase
    .from("workout_sessions")
    .insert({ user_id: userId, created_by: createdBy, title: c.title, date, sport: c.sport ?? null, duration_min: c.duration_min ?? null, status: "prevue", notes: c.notes ?? null })
    .select("id")
    .single();
  if (error || !s) return false;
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
  return true;
}

/** Nom d'exercice → id du catalogue (pour relier les programmes Arrow). */
async function catalogueIds(supabase: DB) {
  const { data } = await supabase.from("exercises").select("id, name");
  return new Map(((data ?? []) as { id: string; name: string }[]).map((e) => [e.name.toLowerCase(), e.id]));
}

/** Personnes visées : moi, des athlètes, des groupes entiers. */
async function targets(supabase: DB, formData: FormData, me: string) {
  const set = new Set<string>();
  if (formData.get("me") === "on") set.add(me);
  formData.getAll("athlete_id").map(String).filter(Boolean).forEach((a) => set.add(a));
  const groups = formData.getAll("group_id").map(String).filter(Boolean);
  if (groups.length) {
    const { data } = await supabase.from("group_members").select("athlete_id").in("group_id", groups);
    (data ?? []).forEach((m: { athlete_id: string }) => set.add(m.athlete_id));
  }
  return Array.from(set);
}

const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

// ---------- Modèles de séance ----------
export async function saveAsTemplate(formData: FormData) {
  const { supabase } = await requireUser();
  const sessionId = String(formData.get("session_id"));
  const c = await snapshot(supabase, sessionId);
  if (!c) throw new Error("Séance introuvable");
  const title = str(formData.get("title")) ?? c.title;
  const { error } = await supabase.from("session_templates").insert({ title, sport: c.sport, content: { ...c, title } });
  if (error) throw new Error(error.message);
  revalidatePath("/programmes");
  redirect(`/seances/${sessionId}?modele=1`);
}

export async function deleteTemplate(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("session_templates").delete().eq("id", String(formData.get("id")));
  revalidatePath("/programmes");
  redirect("/programmes");
}

export async function applyTemplate(formData: FormData) {
  const { supabase, user } = await requireUser();
  const { data: t } = await supabase.from("session_templates").select("*").eq("id", String(formData.get("id"))).single();
  if (!t) throw new Error("Modèle introuvable");
  const date = str(formData.get("date")) ?? today();
  const who = await targets(supabase, formData, user.id);
  if (!who.length) redirect(`/programmes/modele/${t.id}?erreur=${encodeURIComponent("Choisis au moins une personne.")}`);
  const ids = await catalogueIds(supabase);
  let n = 0;
  for (const u of who) if (await insertContent(supabase, u, user.id, date, t.content as SessionContent, ids)) n++;
  revalidatePath("/seances");
  redirect(`/programmes/modele/${t.id}?ok=${encodeURIComponent(`Séance ajoutée au calendrier de ${n} personne(s) le ${date}.`)}`);
}

// ---------- Cycles ----------
export async function createProgram(formData: FormData) {
  const { supabase } = await requireUser();
  const weeks = Math.min(16, Math.max(1, num(formData.get("weeks")) ?? 4));
  const p = {
    pctStep: num(formData.get("pct_step")) ?? 2.5,
    rpeStep: num(formData.get("rpe_step")) ?? 0.5,
    kgStep: num(formData.get("kg_step")) ?? 2.5,
    deload: formData.get("deload") === "on",
  };
  const slots: { tid: string; dow: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const tid = str(formData.get(`slot_${i}_template`));
    if (tid) slots.push({ tid, dow: Number(formData.get(`slot_${i}_dow`) ?? i) });
  }
  if (!slots.length) redirect(`/programmes/nouveau?erreur=${encodeURIComponent("Ajoute au moins une séance modèle dans la semaine.")}`);
  const { data: tpls } = await supabase.from("session_templates").select("id, content").in("id", Array.from(new Set(slots.map((s) => s.tid))));
  const byId = new Map(((tpls ?? []) as { id: string; content: SessionContent }[]).map((t) => [t.id, t.content]));
  const content: ProgramContent = { sessions: [] };
  for (let w = 1; w <= weeks; w++)
    for (const sl of slots) {
      const c = byId.get(sl.tid);
      if (c) content.sessions.push({ week: w, dow: sl.dow, ...progress(c, w, weeks, p) });
    }
  const { data, error } = await supabase
    .from("programs")
    .insert({ name: str(formData.get("name")) ?? "Mon cycle", description: str(formData.get("description")), sport: content.sessions[0]?.sport ?? null, weeks, per_week: slots.length, content })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/programmes");
  redirect(`/programmes/cycle/${data.id}`);
}

export async function copyBuiltin(formData: FormData) {
  const { supabase } = await requireUser();
  const b = builtin(String(formData.get("slug")));
  if (!b) throw new Error("Programme introuvable");
  const { data, error } = await supabase
    .from("programs")
    .insert({ name: `${b.name} (ma version)`, description: b.summary, sport: b.sport, weeks: b.weeks, per_week: b.perWeek, content: b.build() })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  redirect(`/programmes/cycle/${data.id}`);
}

export async function deleteProgram(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("programs").delete().eq("id", String(formData.get("id")));
  revalidatePath("/programmes");
  redirect("/programmes");
}

export async function assignProgram(formData: FormData) {
  const { supabase, user } = await requireUser();
  const kind = String(formData.get("kind"));
  const id = String(formData.get("id"));
  let content: ProgramContent | null = null;
  if (kind === "arrow") content = builtin(id)?.build() ?? null;
  else {
    const { data } = await supabase.from("programs").select("content").eq("id", id).single();
    content = (data?.content as ProgramContent) ?? null;
  }
  if (!content) throw new Error("Programme introuvable");
  const back = `/programmes/${kind}/${id}`;
  const start = mondayOf(str(formData.get("start")) ?? today());
  const who = await targets(supabase, formData, user.id);
  if (!who.length) redirect(`${back}?erreur=${encodeURIComponent("Choisis au moins une personne.")}`);
  const ids = await catalogueIds(supabase);
  let n = 0;
  for (const u of who)
    for (const s of content.sessions) if (await insertContent(supabase, u, user.id, addDays(start, (s.week - 1) * 7 + s.dow), s, ids)) n++;
  revalidatePath("/seances");
  redirect(`${back}?ok=${encodeURIComponent(`${n} séances ajoutées aux calendriers, à partir du lundi ${start}.`)}`);
}

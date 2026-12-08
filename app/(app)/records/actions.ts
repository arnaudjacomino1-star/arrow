"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { parseTestValue, testType } from "@/lib/tests";
import { str, today } from "@/lib/utils";

export async function addTest(formData: FormData) {
  const { supabase, user } = await requireUser();
  const userId = str(formData.get("user_id")) ?? user.id;
  const back = str(formData.get("back")) ?? "/records";
  const type = testType(String(formData.get("test_type")));
  const value = parseTestValue(type.kind, String(formData.get("value") ?? ""));
  if (value == null) redirect(`${back}${back.includes("?") ? "&" : "?"}erreur=${encodeURIComponent("Valeur invalide. Exemples : 120 (kg), 21:30 (temps), 17,5 (km/h).")}`);
  const label = str(formData.get("label"));
  if (type.slug === "custom" && !label) redirect(`${back}${back.includes("?") ? "&" : "?"}erreur=${encodeURIComponent("Donne un nom à ton test personnalisé.")}`);

  const { error } = await supabase.from("performance_tests").insert({
    user_id: userId,
    created_by: user.id,
    test_type: type.slug,
    label: type.slug === "custom" ? label : null,
    value,
    date: str(formData.get("date")) ?? today(),
    notes: str(formData.get("notes")),
  });
  if (error) throw new Error(error.message);
  revalidatePath(back);
  redirect(back);
}

export async function deleteTest(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("performance_tests").delete().eq("id", String(formData.get("id")));
  revalidatePath(String(formData.get("back") ?? "/records"));
}

/** Batterie de tests : enregistre d'un coup tous les champs « t_<test> » remplis. */
export async function saveBattery(formData: FormData) {
  const { supabase, user } = await requireUser();
  const userId = str(formData.get("user_id")) ?? user.id;
  const date = str(formData.get("date")) ?? today();
  const back = str(formData.get("back")) ?? "/records/batterie";
  const rows: Record<string, unknown>[] = [];
  const bad: string[] = [];
  for (const [k, v] of Array.from(formData.entries())) {
    if (!k.startsWith("t_") || !String(v).trim()) continue;
    const type = testType(k.slice(2));
    const value = parseTestValue(type.kind, String(v));
    if (value == null) bad.push(type.label);
    else rows.push({ user_id: userId, created_by: user.id, test_type: type.slug, label: null, value, date, notes: "Batterie de tests" });
  }
  const sep = back.includes("?") ? "&" : "?";
  if (bad.length) redirect(`${back}${sep}erreur=${encodeURIComponent(`Valeur invalide pour : ${bad.join(", ")}. Exemples : 120, 21:30, 17,5.`)}`);
  if (!rows.length) redirect(`${back}${sep}erreur=${encodeURIComponent("Aucun résultat saisi.")}`);
  const { error } = await supabase.from("performance_tests").insert(rows);
  if (error) throw new Error(error.message);
  revalidatePath("/records");
  const prof = `/records/profil${userId !== user.id ? `?u=${userId}&` : "?"}ok=${encodeURIComponent(`${rows.length} résultat(s) enregistré(s).`)}`;
  redirect(prof);
}

/** Planifie une séance « Tests » dans le calendrier (un exercice par test). */
export async function planBattery(formData: FormData) {
  const { supabase, user } = await requireUser();
  const userId = str(formData.get("user_id")) ?? user.id;
  const date = str(formData.get("date")) ?? today();
  const preset = str(formData.get("preset")) ?? "rapide";
  const tests = String(formData.get("tests") ?? "").split(",").filter(Boolean);
  const { insertContent } = await import("@/lib/session-content");
  const id = await insertContent(supabase, userId, user.id, date, {
    title: "Tests de début de saison",
    sport: "prepa-physique",
    duration_min: 60,
    notes: `Après la séance, saisir les résultats dans Records → Profil athlétique → Batterie de tests (${preset}).`,
    blocks: [],
    exercises: tests.map((t) => ({ name: testType(t).label, sets: 1, reps: "test", rest_sec: 180, notes: null })),
  }, new Map());
  if (!id) throw new Error("Impossible de créer la séance");
  revalidatePath("/seances");
  redirect(`/seances/${id}`);
}

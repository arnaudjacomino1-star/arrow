"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { generateSession, type CatEx } from "@/lib/generator";
import { insertContent } from "@/lib/session-content";
import { isValidISODate, today } from "@/lib/utils";

/** Recalcule la séance avec les mêmes réglages (même seed) puis l'enregistre. */
export async function saveGenerated(formData: FormData) {
  const { supabase, user, isStaff } = await requireUser();
  const opts = {
    goal: String(formData.get("goal") ?? "hypertrophie"),
    focus: String(formData.get("focus") ?? "full"),
    duration: Number(formData.get("duration") ?? 45),
    equipment: String(formData.get("eq") ?? "").split(",").filter(Boolean),
    level: String(formData.get("level") ?? "intermediaire"),
    seed: Number(formData.get("seed") ?? 1),
  };
  const d = String(formData.get("date") ?? "");
  const date = isValidISODate(d) ? d : today();
  const forId = isStaff && formData.get("for") ? String(formData.get("for")) : user.id;

  const { data } = await supabase.from("exercises").select("id,name,sports,level,primary_muscles,equipment");
  const s = generateSession((data ?? []) as CatEx[], opts);
  if (!s.exercises.length) redirect("/seances/generer?erreur=" + encodeURIComponent("Aucun exercice trouvé avec ces réglages."));
  const id = await insertContent(supabase, forId, user.id, date, s, new Map());
  if (!id) redirect("/seances/generer?erreur=" + encodeURIComponent("Impossible d'enregistrer la séance."));
  revalidatePath("/seances");
  redirect(`/seances/${id}`);
}

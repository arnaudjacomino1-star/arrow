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

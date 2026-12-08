"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatTestValue, parseTestValue, testType } from "@/lib/tests";
import { str } from "@/lib/utils";

export async function createGoal(formData: FormData) {
  const { supabase, user } = await requireUser();
  const userId = str(formData.get("user_id")) ?? user.id;
  const back = `/objectifs${userId !== user.id ? `?u=${userId}` : ""}`;
  const sep = back.includes("?") ? "&" : "?";
  const tt = str(formData.get("test_type"));
  const deadline = str(formData.get("deadline"));
  let title = str(formData.get("title"));
  let target: number | null = null;
  let higher = true;

  if (tt) {
    const t = testType(tt);
    target = parseTestValue(t.kind, String(formData.get("target") ?? ""));
    if (target == null) redirect(`${back}${sep}erreur=${encodeURIComponent("Objectif chiffré invalide. Exemples : 100, 24:30, 17,5.")}`);
    higher = t.higherIsBetter;
    title = title ?? `${t.label} : ${formatTestValue(t, target)}`;
  }
  if (!title) redirect(`${back}${sep}erreur=${encodeURIComponent("Donne un nom à ton objectif ou choisis un test.")}`);

  // Déjà atteint avec un résultat existant ?
  let achieved: string | null = null;
  if (tt && target != null) {
    const { data: tests } = await supabase.from("performance_tests").select("value").eq("user_id", userId).eq("test_type", tt);
    const vals = ((tests ?? []) as { value: number }[]).map((x) => Number(x.value));
    if (vals.some((v) => (higher ? v >= target! : v <= target!))) achieved = new Date().toISOString();
  }
  const { error } = await supabase.from("goals").insert({ user_id: userId, title, test_type: tt, target_value: target, higher, deadline, achieved_at: achieved });
  if (error) throw new Error(error.message);
  revalidatePath("/objectifs");
  redirect(back);
}

export async function toggleGoal(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  const done = formData.get("done") === "1";
  await supabase.from("goals").update({ achieved_at: done ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath("/objectifs");
}

export async function deleteGoal(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("goals").delete().eq("id", String(formData.get("id")));
  revalidatePath("/objectifs");
}

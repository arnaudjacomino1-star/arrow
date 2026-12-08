"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { num, str, today } from "@/lib/utils";

export async function createChallenge(formData: FormData) {
  const { supabase, user } = await requireUser();
  const title = str(formData.get("title"));
  const metric = String(formData.get("metric") ?? "seances");
  const end = str(formData.get("end_date"));
  if (!title || !end) redirect(`/defis?erreur=${encodeURIComponent("Donne un nom et une date de fin au défi.")}`);
  const { data, error } = await supabase
    .from("challenges")
    .insert({
      owner_id: user.id,
      title,
      metric,
      unit: metric === "manuel" ? str(formData.get("unit")) ?? "reps" : null,
      target: num(formData.get("target")),
      start_date: str(formData.get("start_date")) ?? today(),
      end_date: end,
    })
    .select("id")
    .single();
  if (error || !data) redirect(`/defis?erreur=${encodeURIComponent(error?.message ?? "Création impossible")}`);
  // invitations cochées
  for (const u of formData.getAll("invite").map(String).filter(Boolean)) {
    await supabase.rpc("invite_to_challenge", { p_challenge: data.id, p_user: u });
  }
  revalidatePath("/defis");
  redirect(`/defis/${data.id}`);
}

export async function joinChallenge(formData: FormData) {
  const { supabase } = await requireUser();
  const { data } = await supabase.rpc("join_challenge", { p_code: String(formData.get("code") ?? "") });
  if (!data) redirect(`/defis?erreur=${encodeURIComponent("Aucun défi avec ce code.")}`);
  revalidatePath("/defis");
  redirect(`/defis/${data}`);
}

export async function inviteFriend(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  await supabase.rpc("invite_to_challenge", { p_challenge: id, p_user: String(formData.get("user")) });
  revalidatePath(`/defis/${id}`);
}

export async function addLog(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id"));
  const amount = num(formData.get("amount"));
  if (!amount || amount <= 0) redirect(`/defis/${id}?erreur=${encodeURIComponent("Entre un nombre positif.")}`);
  await supabase.from("challenge_logs").insert({ challenge_id: id, user_id: user.id, amount, date: str(formData.get("date")) ?? today(), note: str(formData.get("note")) });
  revalidatePath(`/defis/${id}`);
}

export async function deleteLog(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("challenge_logs").delete().eq("id", String(formData.get("log")));
  revalidatePath(`/defis/${String(formData.get("id"))}`);
}

export async function leaveChallenge(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id"));
  const { data: c } = await supabase.from("challenges").select("owner_id").eq("id", id).single();
  if (c?.owner_id === user.id) await supabase.from("challenges").delete().eq("id", id);
  else await supabase.from("challenge_members").delete().eq("challenge_id", id).eq("user_id", user.id);
  revalidatePath("/defis");
  redirect("/defis");
}

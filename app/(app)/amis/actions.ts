"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export async function followByCode(formData: FormData) {
  const { supabase } = await requireUser();
  const code = String(formData.get("code") ?? "").trim();
  if (!code) redirect("/amis");
  const { data, error } = await supabase.rpc("follow_by_code", { p_code: code });
  if (error) redirect(`/amis?erreur=${encodeURIComponent(error.message)}`);
  if (!data) redirect(`/amis?erreur=${encodeURIComponent("Aucun compte avec ce code.")}`);
  if (data === "moi") redirect(`/amis?erreur=${encodeURIComponent("C'est ton propre code 😄")}`);
  revalidatePath("/amis");
  redirect(`/amis?ok=${encodeURIComponent(`Demande envoyée à ${data}. Ses records apparaîtront dès qu'il/elle accepte.`)}`);
}

export async function followUser(formData: FormData) {
  const { supabase, user } = await requireUser();
  await supabase.from("follows").insert({ follower_id: user.id, followee_id: String(formData.get("id")) });
  revalidatePath("/amis");
}

export async function answerFollow(formData: FormData) {
  const { supabase, user } = await requireUser();
  const follower = String(formData.get("id"));
  if (formData.get("accept") === "1") {
    await supabase.from("follows").update({ status: "accepted" }).eq("follower_id", follower).eq("followee_id", user.id);
  } else {
    await supabase.from("follows").delete().eq("follower_id", follower).eq("followee_id", user.id);
  }
  revalidatePath("/amis");
}

export async function unfollow(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id"));
  if (formData.get("side") === "follower") await supabase.from("follows").delete().eq("follower_id", id).eq("followee_id", user.id);
  else await supabase.from("follows").delete().eq("follower_id", user.id).eq("followee_id", id);
  revalidatePath("/amis");
}

export async function saveSharing(formData: FormData) {
  const { supabase, user } = await requireUser();
  await supabase
    .from("profiles")
    .update({ share_prs: formData.get("share_prs") === "on", share_sessions: formData.get("share_sessions") === "on" })
    .eq("id", user.id);
  revalidatePath("/amis");
  redirect(`/amis?ok=${encodeURIComponent("Préférences de partage enregistrées.")}`);
}

/** Réagir à une activité (cliquer sur la même réaction l'enlève). */
export async function toggleReaction(activityId: string, emoji: string) {
  const { supabase, user } = await requireUser();
  if (!["🔥", "💪", "👏"].includes(emoji)) return;
  const { data: cur } = await supabase.from("activity_reactions").select("emoji").eq("activity_id", activityId).eq("user_id", user.id).maybeSingle();
  if (cur?.emoji === emoji) await supabase.from("activity_reactions").delete().eq("activity_id", activityId).eq("user_id", user.id);
  else if (cur) await supabase.from("activity_reactions").update({ emoji }).eq("activity_id", activityId).eq("user_id", user.id);
  else await supabase.from("activity_reactions").insert({ activity_id: activityId, user_id: user.id, emoji });
  revalidatePath("/tableau-de-bord");
  revalidatePath("/amis");
}

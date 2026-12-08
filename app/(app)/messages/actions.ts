"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { str } from "@/lib/utils";

export async function sendMessage(formData: FormData) {
  const { supabase } = await requireUser();
  const to = String(formData.get("to"));
  const body = str(formData.get("body"));
  if (!body) return;
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", to).maybeSingle();
  const prenom = (p?.full_name ?? "").split(" ")[0];
  const { error } = await supabase.from("messages").insert({ recipient_id: to, body: body.replace(/\{prenom\}/g, prenom) });
  if (error) throw new Error("Message non envoyé : vous devez être coach / athlète l'un de l'autre.");
  revalidatePath(`/messages/${to}`);
}

/** Message envoyé d'un coup à plusieurs athlètes (groupes ou tous). {prenom} est personnalisé. */
export async function sendGroupMessage(formData: FormData) {
  const { supabase, user, isStaff } = await requireUser();
  if (!isStaff) return;
  const body = str(formData.get("body"));
  if (!body) redirect(`/messages?erreur=${encodeURIComponent("Écris un message.")}`);
  const ids = new Set<string>();
  const groups = formData.getAll("group_id").map(String).filter(Boolean);
  if (formData.get("all") === "on") {
    const { data } = await supabase.from("coach_athletes").select("athlete_id").eq("coach_id", user.id);
    (data ?? []).forEach((r: { athlete_id: string }) => ids.add(r.athlete_id));
  }
  if (groups.length) {
    const { data } = await supabase.from("group_members").select("athlete_id").in("group_id", groups);
    (data ?? []).forEach((r: { athlete_id: string }) => ids.add(r.athlete_id));
  }
  ids.delete(user.id);
  if (!ids.size) redirect(`/messages?erreur=${encodeURIComponent("Choisis au moins un groupe ou « tous mes athlètes ».")}`);
  const { data: ps } = await supabase.from("profiles").select("id, full_name").in("id", Array.from(ids));
  const first = (id: string) => (((ps ?? []) as { id: string; full_name: string | null }[]).find((p) => p.id === id)?.full_name ?? "").split(" ")[0] || "";
  const rows = Array.from(ids).map((id) => ({ recipient_id: id, body: body!.replace(/\{prenom\}/g, first(id)).replace(/\s+([,!])/g, "$1") }));
  const { error } = await supabase.from("messages").insert(rows);
  if (error) redirect(`/messages?erreur=${encodeURIComponent("Envoi impossible : " + error.message)}`);
  revalidatePath("/messages");
  redirect(`/messages?ok=${encodeURIComponent(`Message envoyé à ${rows.length} athlète(s).`)}`);
}

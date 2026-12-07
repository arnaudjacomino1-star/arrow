"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { createClient } from "@/lib/supabase/server";
import { HEALTH_FIELDS, QAAP_QUESTIONS } from "@/lib/health";
import { num, str } from "@/lib/utils";

// ---------- Photo de profil ----------
async function clearOldAvatars(supabase: ReturnType<typeof createClient>, uid: string) {
  const { data } = await supabase.storage.from("avatars").list(uid);
  if (data?.length) await supabase.storage.from("avatars").remove(data.map((f: { name: string }) => `${uid}/${f.name}`));
}

export async function uploadAvatar(formData: FormData) {
  const { supabase, user } = await requireUser();
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) throw new Error("Aucune photo reçue.");
  if (!file.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Photo trop lourde (5 Mo max).");

  await clearOldAvatars(supabase, user.id);
  const path = `${user.id}/avatar-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: true });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", user.id);
  revalidatePath("/", "layout");
}

export async function removeAvatar() {
  const { supabase, user } = await requireUser();
  await clearOldAvatars(supabase, user.id);
  await supabase.from("profiles").update({ avatar_url: null }).eq("id", user.id);
  revalidatePath("/", "layout");
}

// ---------- Questionnaire complet ----------
export async function saveQuestionnaire(formData: FormData) {
  const { supabase, user, profile } = await requireUser();

  const { error: pErr } = await supabase
    .from("profiles")
    .update({
      full_name: str(formData.get("full_name")) ?? profile.full_name,
      sex: str(formData.get("sex")),
      birth_date: str(formData.get("birth_date")),
      height_cm: num(formData.get("height_cm")),
      phone: str(formData.get("phone")),
      city: str(formData.get("city")),
      main_sport: str(formData.get("main_sport")),
      other_sports: str(formData.get("other_sports")),
      level: str(formData.get("level")),
      experience_years: num(formData.get("experience_years")),
      sessions_per_week: num(formData.get("sessions_per_week")),
      goals: str(formData.get("goals")),
      emergency_name: str(formData.get("emergency_name")),
      emergency_phone: str(formData.get("emergency_phone")),
      onboarded_at: profile.onboarded_at ?? new Date().toISOString(),
    })
    .eq("id", user.id);
  if (pErr) throw new Error(pErr.message);

  const qaap: Record<string, boolean> = {};
  for (const q of QAAP_QUESTIONS) {
    const v = formData.get(`qaap_${q.key}`);
    if (v === "oui" || v === "non") qaap[q.key] = v === "oui";
  }
  const health: Record<string, unknown> = {
    user_id: user.id,
    qaap,
    doctor_name: str(formData.get("doctor_name")),
    certificate_date: str(formData.get("certificate_date")),
    other: str(formData.get("other")),
    share_with_coach: formData.get("share_with_coach") === "on",
    updated_at: new Date().toISOString(),
  };
  for (const f of HEALTH_FIELDS) health[f.key] = str(formData.get(f.key));

  const { error: hErr } = await supabase.from("athlete_health").upsert(health, { onConflict: "user_id" });
  if (hErr) throw new Error(hErr.message);

  revalidatePath("/", "layout");
  redirect("/profil?ok=" + encodeURIComponent("Profil complet enregistré 💪"));
}

// ---------- Suppression du compte (RGPD) ----------
export async function deleteAccount(formData: FormData) {
  const { supabase, user } = await requireUser();
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "SUPPRIMER") {
    redirect("/profil?erreur=" + encodeURIComponent("Tape SUPPRIMER en majuscules pour confirmer."));
  }
  await clearOldAvatars(supabase, user.id);
  const { error } = await supabase.rpc("delete_my_account");
  if (error) redirect("/profil?erreur=" + encodeURIComponent(error.message));
  await supabase.auth.signOut();
  redirect("/connexion?info=compte-supprime");
}

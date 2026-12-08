"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { commaList, lines, str } from "@/lib/utils";

export async function saveExercise(formData: FormData) {
  const { supabase, user } = await requireStaff();
  const id = str(formData.get("id"));

  const name = str(formData.get("name"));
  if (!name) throw new Error("Le nom de l'exercice est obligatoire.");

  // Upload éventuel d'un schéma / image
  let imageUrl = str(formData.get("image_url"));
  const file = formData.get("image_file");
  if (file instanceof File && file.size > 0) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
    const path = `exercices/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("exercise-media").upload(path, file, { contentType: file.type });
    if (upErr) throw new Error(`Upload impossible : ${upErr.message}`);
    imageUrl = supabase.storage.from("exercise-media").getPublicUrl(path).data.publicUrl;
  }

  const payload = {
    name,
    sports: formData.getAll("sports").map(String),
    level: str(formData.get("level")) ?? "debutant",
    description: str(formData.get("description")),
    instructions: lines(formData.get("instructions")),
    simplifications: lines(formData.get("simplifications")),
    progressions: lines(formData.get("progressions")),
    key_points: lines(formData.get("key_points")),
    success_criteria: lines(formData.get("success_criteria")),
    common_mistakes: lines(formData.get("common_mistakes")),
    primary_muscles: formData.getAll("primary_muscles").map(String),
    secondary_muscles: formData.getAll("secondary_muscles").map(String),
    equipment: commaList(formData.get("equipment")),
    video_url: str(formData.get("video_url")),
    image_url: imageUrl,
    court_diagram: str(formData.get("court_template"))
      ? { template: str(formData.get("court_template")), format: str(formData.get("court_format")) ?? undefined, notes: str(formData.get("court_notes")) ?? undefined }
      : null,
  };

  let savedId = id;
  if (id) {
    const { error } = await supabase.from("exercises").update(payload).eq("id", id);
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase.from("exercises").insert({ ...payload, created_by: user.id }).select("id").single();
    if (error) throw new Error(error.message);
    savedId = data.id as string;
  }

  revalidatePath("/catalogue");
  redirect(`/catalogue/${savedId}`);
}

export async function deleteExercise(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = String(formData.get("id"));
  const { error } = await supabase.from("exercises").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/catalogue");
  redirect("/catalogue");
}

/** Ajoute / change rapidement la vidéo de démonstration d'un exercice (coach). */
export async function setExerciseVideo(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = String(formData.get("id"));
  const back = String(formData.get("back") ?? `/catalogue/${id}`);
  const url = String(formData.get("video_url") ?? "").trim();
  if (url && !/^https?:\/\//.test(url)) redirect(`${back}${back.includes("?") ? "&" : "?"}erreur=${encodeURIComponent("Colle un lien complet (https://…).")}`);
  const { error } = await supabase.from("exercises").update({ video_url: url || null }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/catalogue/${id}`);
  revalidatePath("/catalogue/videos");
  redirect(back);
}

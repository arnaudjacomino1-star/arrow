"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { str } from "@/lib/utils";

export async function addVideo(path: string, exerciseName: string | null, sessionExerciseId: string | null, note: string | null) {
  const { supabase, user } = await requireUser();
  if (!path.startsWith(`${user.id}/`)) throw new Error("Chemin invalide");
  const { error } = await supabase.from("exercise_videos").insert({
    path,
    exercise_name: exerciseName,
    session_exercise_id: sessionExerciseId,
    note: note?.trim() || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/videos");
}

export async function commentVideo(formData: FormData) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("exercise_videos")
    .update({ coach_comment: str(formData.get("comment")), commented_by: user.id, commented_at: new Date().toISOString() })
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath("/videos");
}

export async function deleteVideo(formData: FormData) {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("exercise_videos").select("path").eq("id", String(formData.get("id"))).single();
  if (data) await supabase.storage.from("videos").remove([data.path]);
  await supabase.from("exercise_videos").delete().eq("id", String(formData.get("id")));
  revalidatePath("/videos");
}

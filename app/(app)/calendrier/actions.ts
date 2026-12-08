"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { isValidISODate } from "@/lib/utils";

/** Déplace une séance à une autre date (glisser-déposer du planning). */
export async function moveSession(id: string, date: string) {
  const { supabase } = await requireStaff();
  if (!isValidISODate(date)) return { error: "Date invalide" };
  const { error } = await supabase.from("workout_sessions").update({ date }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/calendrier");
  revalidatePath("/seances");
  return { ok: true };
}

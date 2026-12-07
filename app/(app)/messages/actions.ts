"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { str } from "@/lib/utils";

export async function sendMessage(formData: FormData) {
  const { supabase } = await requireUser();
  const to = String(formData.get("to"));
  const body = str(formData.get("body"));
  if (!body) return;
  const { error } = await supabase.from("messages").insert({ recipient_id: to, body });
  if (error) throw new Error("Message non envoyé : vous devez être coach / athlète l'un de l'autre.");
  revalidatePath(`/messages/${to}`);
}

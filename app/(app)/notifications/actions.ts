"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function markAllRead() {
  const { supabase, user } = await requireUser();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/", "layout");
}

export async function clearRead() {
  const { supabase, user } = await requireUser();
  await supabase.from("notifications").delete().eq("user_id", user.id).not("read_at", "is", null);
  revalidatePath("/", "layout");
}

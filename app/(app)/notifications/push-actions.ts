"use server";

import { requireUser } from "@/lib/auth";

export async function savePushSubscription(endpoint: string, userAgent: string) {
  const { supabase, user } = await requireUser();
  if (!endpoint.startsWith("https://")) throw new Error("Adresse invalide");
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({ user_id: user.id, endpoint, user_agent: userAgent.slice(0, 200) });
  if (error) throw new Error(error.message);
}

export async function deletePushSubscription(endpoint: string) {
  const { supabase } = await requireUser();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}

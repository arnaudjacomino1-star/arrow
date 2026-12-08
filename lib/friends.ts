import type { createClient } from "@/lib/supabase/server";

/** Mes amis : personnes que je suis ou qui me suivent (abonnement accepté). */
export async function myFriends(supabase: ReturnType<typeof createClient>, me: string) {
  const { data, error } = await supabase.from("follows").select("follower_id, followee_id").eq("status", "accepted");
  if (error) return [] as { id: string; full_name: string | null; avatar_url: string | null }[];
  const ids = Array.from(new Set(((data ?? []) as { follower_id: string; followee_id: string }[]).flatMap((f) => [f.follower_id, f.followee_id]).filter((x) => x !== me)));
  if (!ids.length) return [];
  const { data: ps } = await supabase.from("profiles").select("id, full_name, avatar_url").in("id", ids).order("full_name");
  return (ps ?? []) as { id: string; full_name: string | null; avatar_url: string | null }[];
}

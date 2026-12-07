import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Récupère l'utilisateur connecté + son profil, ou renvoie vers la connexion. */
export async function requireUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");

  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const profile = (data ?? { id: user.id, role: "athlete", full_name: user.email }) as Profile;

  return { supabase, user, profile, isStaff: profile.role === "coach" || profile.role === "admin" };
}

export async function requireStaff() {
  const ctx = await requireUser();
  if (!ctx.isStaff) redirect("/catalogue");
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireUser();
  if (ctx.profile.role !== "admin") redirect("/tableau-de-bord");
  return ctx;
}

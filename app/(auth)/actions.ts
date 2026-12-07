"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) redirect(`/connexion?erreur=${encodeURIComponent("Email ou mot de passe incorrect")}`);
  redirect("/tableau-de-bord");
}

export async function signUp(formData: FormData) {
  const supabase = createClient();
  const origin = headers().get("origin") ?? "";
  const password = String(formData.get("password"));
  if (password.length < 8) {
    redirect(`/inscription?erreur=${encodeURIComponent("Le mot de passe doit faire au moins 8 caractères")}`);
  }

  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email")),
    password,
    options: {
      data: { full_name: String(formData.get("full_name") ?? "").trim() },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });
  if (error) redirect(`/inscription?erreur=${encodeURIComponent(error.message)}`);

  // Si la confirmation par email est activée, il n'y a pas encore de session.
  if (!data.session) redirect("/connexion?info=verifie-email");
  redirect("/tableau-de-bord");
}

export async function signOut() {
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}

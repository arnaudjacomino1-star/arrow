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

export async function requestPasswordReset(formData: FormData) {
  const supabase = createClient();
  const origin = headers().get("origin") ?? "";
  const email = String(formData.get("email") ?? "").trim();
  if (email) {
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/nouveau-mot-de-passe`,
    });
  }
  // Même message que le compte existe ou non (on ne révèle pas qui est inscrit).
  redirect("/mot-de-passe-oublie?envoye=1");
}

export async function updatePassword(formData: FormData) {
  const supabase = createClient();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) redirect(`/nouveau-mot-de-passe?erreur=${encodeURIComponent("8 caractères minimum")}`);
  if (password !== confirm) redirect(`/nouveau-mot-de-passe?erreur=${encodeURIComponent("Les deux mots de passe sont différents")}`);
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect(`/nouveau-mot-de-passe?erreur=${encodeURIComponent(error.message)}`);
  redirect("/profil?ok=" + encodeURIComponent("Mot de passe modifié ✓"));
}

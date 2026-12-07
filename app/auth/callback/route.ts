import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Lien de confirmation d'email : échange le code contre une session.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = createClient();
    await supabase.auth.exchangeCodeForSession(code);
  }
  // ?next=/nouveau-mot-de-passe (lien « mot de passe oublié ») — chemins internes uniquement
  const next = searchParams.get("next");
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/tableau-de-bord";
  return NextResponse.redirect(`${origin}${safe}`);
}

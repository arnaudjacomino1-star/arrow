import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, isConfigured, PROVIDERS, type ProviderId } from "@/lib/connectors";
import { redirectUriFor } from "@/lib/healthSync";
import { createClient } from "@/lib/supabase/server";

// Étape 1 : envoie l'utilisateur sur la page de connexion du service (Withings, Oura…)
export async function GET(req: NextRequest, { params }: { params: { provider: string } }) {
  const p = params.provider as ProviderId;
  const origin = req.nextUrl.origin;
  if (!PROVIDERS.some((x) => x.id === p)) return NextResponse.redirect(`${origin}/sante`);
  if (!isConfigured(p)) {
    return NextResponse.redirect(`${origin}/sante?erreur=${encodeURIComponent(`${p} n'est pas encore activé : il manque ses clés (voir le README).`)}`);
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/connexion`);

  const state = crypto.randomUUID();
  const res = NextResponse.redirect(authorizeUrl(p, state, redirectUriFor(origin, p)));
  res.cookies.set(`oauth_${p}`, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.nextUrl.protocol === "https:",
    maxAge: 600,
    path: "/",
  });
  return res;
}

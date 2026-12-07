import { NextResponse, type NextRequest } from "next/server";
import { exchangeCode, PROVIDERS, type ProviderId } from "@/lib/connectors";
import { redirectUriFor, runSync } from "@/lib/healthSync";
import { createClient } from "@/lib/supabase/server";

// Étape 2 : le service renvoie ici avec un code, qu'on échange contre des jetons.
export async function GET(req: NextRequest, { params }: { params: { provider: string } }) {
  const p = params.provider as ProviderId;
  const origin = req.nextUrl.origin;
  const back = (msg: string, ok = false) =>
    NextResponse.redirect(`${origin}/sante?${ok ? "connecte" : "erreur"}=${encodeURIComponent(msg)}`);

  if (!PROVIDERS.some((x) => x.id === p)) return back("Service inconnu.");
  const q = req.nextUrl.searchParams;
  if (q.get("error")) return back(`Connexion annulée (${q.get("error")}).`);
  const code = q.get("code");
  const state = q.get("state");
  if (!code || !state || state !== req.cookies.get(`oauth_${p}`)?.value) return back("La connexion a expiré, réessaie.");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/connexion`);

  try {
    const tokens = await exchangeCode(p, code, redirectUriFor(origin, p), user.id);
    const { error } = await supabase.from("health_connections").upsert(
      { user_id: user.id, provider: p, ...tokens, last_error: null },
      { onConflict: "user_id,provider" }
    );
    if (error) throw new Error(error.message);
  } catch (e) {
    return back(`Connexion impossible : ${e instanceof Error ? e.message : "erreur inconnue"}`);
  }

  // Première synchronisation (on ne bloque pas la connexion si elle échoue)
  const name = PROVIDERS.find((x) => x.id === p)!.name;
  try {
    const c = await runSync(supabase, user.id, p, p === "dexcom" ? 60 : 90);
    const res = back(`${name} connecté : ${c.days} jours, ${c.sleeps} nuits, ${c.body} pesées, ${c.workouts} séances récupérés.`, true);
    res.cookies.delete(`oauth_${p}`);
    return res;
  } catch {
    return back(`${name} connecté. La première synchronisation n'a pas abouti, clique sur « Synchroniser » dans un moment.`, true);
  }
}

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendWakeUps } from "@/lib/webpush";

export const dynamic = "force-dynamic";

// Appelée par la base de données (pg_net) à chaque nouvelle notification.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { secret?: string; endpoints?: string[] } | null;
  const secret = process.env.PUSH_SECRET;
  if (!secret || !body || body.secret !== secret) return NextResponse.json({ error: "Interdit" }, { status: 403 });
  const endpoints = (body.endpoints ?? []).filter((e) => typeof e === "string" && e.startsWith("https://")).slice(0, 20);
  const result = await sendWakeUps(endpoints);
  if (result.dead.length) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!
    );
    await supabase.rpc("push_forget", { p_secret: secret, p_endpoints: result.dead });
  }
  return NextResponse.json({ sent: result.sent, removed: result.dead.length });
}

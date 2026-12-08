import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Dernière notification non lue (lue par le service worker quand un push arrive).
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({}, { status: 401 });
  const { data } = await supabase
    .from("notifications")
    .select("id, title, body, link")
    .eq("user_id", user.id)
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return NextResponse.json(data ?? {}, { headers: { "Cache-Control": "no-store" } });
}

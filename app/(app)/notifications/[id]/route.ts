import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Clic sur une notification : marquée lue, puis on suit son lien.
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", params.id).select("link").maybeSingle();
  const link = data?.link && data.link.startsWith("/") ? data.link : "/notifications";
  return NextResponse.redirect(new URL(link, request.url));
}

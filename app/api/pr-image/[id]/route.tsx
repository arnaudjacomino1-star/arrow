import { ImageResponse } from "next/og";
import { describe, type Activity } from "@/lib/feed";
import { createClient } from "@/lib/supabase/server";
import { formatTestValue, testType } from "@/lib/tests";

export const runtime = "nodejs";

/** Image « story » (1080 × 1920) d'un record, à partager sur Instagram / WhatsApp. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data } = await supabase.from("activities").select("*").eq("id", params.id).maybeSingle();
  if (!data) return new Response("Introuvable", { status: 404 });
  const a = data as Activity;
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", a.user_id).maybeSingle();
  const d = describe(a);
  const v = a.value != null ? Number(a.value) : null;
  const prev = a.prev != null ? Number(a.prev) : null;

  let big = "";
  let what = a.label;
  let before = "";
  if (a.kind === "pr_test") {
    const t = testType(a.label);
    big = v != null ? formatTestValue(t, v) : "";
    what = t.label;
    before = prev != null ? `avant : ${formatTestValue(t, prev)}` : "";
  } else if (a.kind === "pr_e1rm") {
    big = `${String(v).replace(".", ",")} kg`;
    what = `${a.label} · 1RM estimé`;
    before = prev != null && v != null ? `+${String(Math.round((v - prev) * 2) / 2).replace(".", ",")} kg` : "";
  } else if (a.kind === "wod") {
    big = (a.text ?? "").replace(" (Rx)", "");
    what = d.title.replace(/^(Premier|Nouveau record sur le) /, "");
    before = a.text?.includes("(Rx)") ? "Rx" : "";
  } else {
    big = v ? `${Math.round(v)} min` : "Séance";
    what = a.label;
    before = a.text ?? "";
  }
  const headline = a.kind === "seance" ? "SÉANCE FAITE" : a.kind === "wod" && prev == null ? "PREMIER WOD" : "NOUVEAU RECORD";
  const date = new Date(a.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "120px 90px",
          color: "white",
          background: "linear-gradient(160deg, #1a0b33 0%, #4c1d95 38%, #b91c1c 78%, #f97316 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 44, letterSpacing: 14, opacity: 0.85 }}>ARROW ATHLETICS</div>
          <div style={{ marginTop: 18, width: 160, height: 10, borderRadius: 5, background: "white", opacity: 0.85 }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 60, letterSpacing: 8, opacity: 0.9 }}>{headline}</div>
          <div style={{ display: "flex", fontSize: big.length > 9 ? 190 : 260, lineHeight: 1, marginTop: 20, letterSpacing: -6 }}>{big}</div>
          <div style={{ display: "flex", fontSize: 72, marginTop: 30, lineHeight: 1.15 }}>{what}</div>
          {before && <div style={{ display: "flex", fontSize: 54, marginTop: 24, opacity: 0.8 }}>{before}</div>}
          <div style={{ display: "flex", marginTop: 40 }}>
            <div style={{ display: "flex", fontSize: 40, padding: "12px 30px", borderRadius: 999, background: "rgba(0,0,0,0.3)" }}>{d.badge}</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 64 }}>{p?.full_name ?? "Athlète"}</div>
          <div style={{ fontSize: 40, opacity: 0.75, marginTop: 8 }}>{date}</div>
        </div>
      </div>
    ),
    { width: 1080, height: 1920 }
  );
}

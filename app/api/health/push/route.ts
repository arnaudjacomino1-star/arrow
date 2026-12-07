import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

// Reçoit les données envoyées chaque jour par le raccourci iPhone (app Raccourcis).
// Exemple de corps JSON : { "date": "2026-12-07", "steps": 8432, "resting_hr": 52, "hrv": 68, "weight_kg": 78.2, "sleep_h": 7.5 }

/** "8 432", "52 bpm", "77,9 kg" → nombre */
function toNum(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const m = v.replace(/\s| | /g, "").replace(",", ".").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function toDate(v: unknown): string {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

function normalize(raw: Record<string, unknown>) {
  const pick = (...keys: string[]) => {
    for (const k of keys) if (raw[k] !== undefined && raw[k] !== "") return toNum(raw[k]);
    return null;
  };
  let glucose = pick("glucose_avg", "glycemie", "glucose");
  if (glucose != null && glucose < 35) glucose = glucose * 18.0156; // mmol/L → mg/dL
  const sleepH = pick("sleep_h", "sommeil_h");
  const sleepMin = pick("sleep_min", "sommeil_min") ?? (sleepH != null ? sleepH * 60 : null);
  return {
    date: toDate(raw.date),
    steps: pick("steps", "pas"),
    active_kcal: pick("active_kcal", "calories_actives", "calories"),
    resting_hr: pick("resting_hr", "fc_repos"),
    hrv: pick("hrv", "vfc"),
    vo2max: pick("vo2max"),
    glucose_avg: glucose != null ? Math.round(glucose * 10) / 10 : null,
    weight_kg: pick("weight_kg", "poids"),
    sleep_min: sleepMin != null ? Math.round(sleepMin) : null,
  };
}

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim() || req.nextUrl.searchParams.get("token") || "";
  if (!token) return NextResponse.json({ ok: false, erreur: "Jeton manquant" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, erreur: "Le corps doit être du JSON" }, { status: 400 });
  }
  const list = (Array.isArray(body) ? body : [body]).filter((x): x is Record<string, unknown> => !!x && typeof x === "object");
  const rows = list.slice(0, 400).map(normalize);

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("push_health", { p_token: token, p_rows: rows });
  if (error) {
    const status = error.message.includes("Jeton invalide") ? 401 : 400;
    return NextResponse.json({ ok: false, erreur: error.message }, { status });
  }
  return NextResponse.json({ ok: true, jours: data, recu: rows });
}

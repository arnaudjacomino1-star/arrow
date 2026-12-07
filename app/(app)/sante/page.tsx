import { headers } from "next/headers";
import { AutoSync } from "@/components/AutoSync";
import { Connections, type ConnectionRow } from "@/components/Connections";
import { HealthImport } from "@/components/HealthImport";
import { ShortcutSetup } from "@/components/ShortcutSetup";
import { isConfigured, type ProviderId } from "@/lib/connectors";
import { LineChart } from "@/components/LineChart";
import { requireUser } from "@/lib/auth";
import { addDays, today } from "@/lib/utils";

interface HealthRow {
  date: string;
  steps: number | null;
  active_kcal: number | null;
  resting_hr: number | null;
  hrv: number | null;
  vo2max: number | null;
  glucose_avg: number | null;
  glucose_min: number | null;
  glucose_max: number | null;
  glucose_tir: number | null;
}

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null).map(Number);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

function Stat({ label, value, unit, sub, warn }: { label: string; value: string; unit?: string; sub?: string; warn?: boolean }) {
  return (
    <div className="card">
      <p className="label">{label}</p>
      <p className={`font-display text-3xl font-bold ${warn ? "text-arrow-400" : ""}`}>
        {value}
        {unit && <span className="ml-1 text-lg text-zinc-500">{unit}</span>}
      </p>
      {sub && <p className="text-xs text-zinc-500">{sub}</p>}
    </div>
  );
}

export default async function SantePage({ searchParams }: { searchParams: { p?: string; connecte?: string; erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const t = today();
  const days = searchParams.p === "365" ? 365 : searchParams.p === "30" ? 30 : 90;

  const [{ data }, { data: imp }] = await Promise.all([
    supabase.from("health_daily").select("*").eq("user_id", user.id).gte("date", addDays(t, -days)).order("date"),
    supabase.from("health_imports").select("created_at, days, workouts").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
  ]);
  const rows = (data ?? []) as HealthRow[];
  const [{ data: cx }, { data: tok }] = await Promise.all([
    supabase.from("health_connections").select("provider, last_sync_at, last_error").eq("user_id", user.id),
    supabase.from("health_push_tokens").select("last_used_at").eq("user_id", user.id).maybeSingle(),
  ]);
  const configured = Object.fromEntries((["withings", "oura", "polar", "dexcom"] as ProviderId[]).map((p) => [p, isConfigured(p)])) as Record<ProviderId, boolean>;
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const pushUrl = `${process.env.APP_URL || `${proto}://${host}`}/api/health/push`;
  const last7 = rows.filter((r) => r.date >= addDays(t, -6));
  const prev7 = rows.filter((r) => r.date >= addDays(t, -13) && r.date < addDays(t, -6));
  const lastImport = imp?.[0] as { created_at: string } | undefined;

  const steps7 = avg(last7.map((r) => r.steps));
  const rhr7 = avg(last7.map((r) => r.resting_hr));
  const rhrPrev = avg(prev7.map((r) => r.resting_hr));
  const hrv7 = avg(last7.map((r) => r.hrv));
  const hrvPrev = avg(prev7.map((r) => r.hrv));
  const kcal7 = avg(last7.map((r) => r.active_kcal));
  const vo2 = [...rows].reverse().find((r) => r.vo2max != null)?.vo2max ?? null;
  const glu7 = avg(last7.map((r) => r.glucose_avg));
  const tir7 = avg(last7.map((r) => r.glucose_tir));
  const hasGlucose = rows.some((r) => r.glucose_avg != null);

  const series = (key: keyof HealthRow) =>
    rows.filter((r) => r[key] != null).map((r) => ({ date: r.date, value: Number(r[key]) }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h1">Santé</h1>
          <p className="text-sm text-zinc-400">
            {lastImport
              ? `Dernier import : ${new Date(lastImport.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`
              : "Aucune donnée pour l'instant : importe ton export Apple Santé ci-dessous."}
          </p>
        </div>
        <div className="flex gap-1">
          {[30, 90, 365].map((p) => (
            <a key={p} href={`/sante?p=${p}`} className={`btn px-3 py-1.5 ${days === p ? "bg-arrow-600/20 text-white" : "btn-ghost"}`}>
              {p === 365 ? "1 an" : `${p} j`}
            </a>
          ))}
        </div>
      </div>

      <AutoSync />
      {searchParams.connecte && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">✅ {searchParams.connecte}</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      {rows.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Pas / jour (7 j)" value={steps7 != null ? Math.round(steps7).toLocaleString("fr-FR") : "—"} />
          <Stat
            label="FC au repos (7 j)"
            value={rhr7 != null ? rhr7.toFixed(0) : "—"}
            unit="bpm"
            sub={rhr7 != null && rhrPrev != null ? `${rhr7 - rhrPrev >= 0 ? "+" : ""}${(rhr7 - rhrPrev).toFixed(1)} vs semaine précédente` : undefined}
            warn={rhr7 != null && rhrPrev != null && rhr7 - rhrPrev >= 5}
          />
          <Stat
            label="VFC (7 j)"
            value={hrv7 != null ? hrv7.toFixed(0) : "—"}
            unit="ms"
            sub={hrv7 != null && hrvPrev != null ? `${hrv7 - hrvPrev >= 0 ? "+" : ""}${(hrv7 - hrvPrev).toFixed(0)} ms vs semaine précédente` : undefined}
            warn={hrv7 != null && hrvPrev != null && hrv7 < hrvPrev * 0.85}
          />
          <Stat label="Énergie active (7 j)" value={kcal7 != null ? Math.round(kcal7).toString() : "—"} unit="kcal/j" sub={vo2 != null ? `VO2max : ${vo2}` : undefined} />
          {hasGlucose && (
            <>
              <Stat label="Glycémie moyenne (7 j)" value={glu7 != null ? glu7.toFixed(0) : "—"} unit="mg/dL" sub={glu7 != null ? `≈ ${(glu7 / 18.0156).toFixed(1)} mmol/L` : undefined} />
              <Stat label="Temps dans la cible (7 j)" value={tir7 != null ? tir7.toFixed(0) : "—"} unit="%" sub="Entre 70 et 180 mg/dL" warn={tir7 != null && tir7 < 70} />
            </>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <p className="text-xs text-zinc-500">
          Repères : une FC au repos qui monte de 5 bpm ou plus, ou une VFC qui baisse nettement sur plusieurs jours, peut signaler de la fatigue ou un début de maladie. Pense à alléger l&apos;entraînement. En cas de doute, demande l&apos;avis d&apos;un médecin.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {rows.length > 0 ? (
            <>
              <div className="card">
                <h2 className="card-title">FC au repos (bpm)</h2>
                <div className="mt-4"><LineChart points={series("resting_hr")} unit="bpm" color="#ef4444" decimals={0} /></div>
              </div>
              <div className="card">
                <h2 className="card-title">VFC (ms)</h2>
                <div className="mt-4"><LineChart points={series("hrv")} unit="ms" color="#8b5cf6" decimals={0} /></div>
              </div>
              <div className="card">
                <h2 className="card-title">Pas par jour</h2>
                <div className="mt-4"><LineChart points={series("steps")} unit="pas" color="#22c55e" decimals={0} /></div>
              </div>
              {hasGlucose && (
                <div className="card">
                  <h2 className="card-title">Glycémie moyenne (mg/dL)</h2>
                  <div className="mt-4"><LineChart points={series("glucose_avg")} unit="mg/dL" color="#eab308" decimals={0} /></div>
                </div>
              )}
            </>
          ) : (
            <div className="card text-sm text-zinc-400">
              Tes courbes (FC au repos, VFC, pas, glycémie…) apparaîtront ici après ton premier import. Le poids va dans l&apos;onglet <b>Corps</b>, les nuits dans <b>Sommeil</b> et les entraînements dans <b>Séances</b>.
            </div>
          )}
        </div>

        <aside className="space-y-6">
          <Connections rows={(cx ?? []) as ConnectionRow[]} configured={configured} />
          <ShortcutSetup pushUrl={pushUrl} hasToken={!!tok} lastUsed={(tok as { last_used_at: string | null } | null)?.last_used_at ?? null} />
          <HealthImport />
          <div className="card space-y-2 text-sm text-zinc-300">
            <h2 className="card-title">Strava, Garmin et les autres</h2>
            <p>Pas de connexion directe pour ces apps. Active leur partage vers <b>Apple Santé</b> : le raccourci iPhone ou l&apos;import les récupère ensuite.</p>
            <ul className="list-disc space-y-1 pl-5 text-zinc-400">
              <li><b>Strava, Garmin Connect, Withings, Oura, Polar Flow</b> : dans les réglages de chaque app, cherche « Santé » ou « Apple Health » et active le partage.</li>
              <li><b>Dexcom G7</b> : dans l&apos;app G7, active le partage vers Apple Santé. La glycémie y arrive avec quelques heures de décalage.</li>
              <li>Vérifie dans l&apos;app Santé → profil → <b>Apps</b> que chaque app a bien l&apos;autorisation d&apos;écrire.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

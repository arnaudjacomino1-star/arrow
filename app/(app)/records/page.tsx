import Link from "next/link";
import { AddTestForm, RecordsBoard, type TestRow } from "@/components/Records";
import { requireUser } from "@/lib/auth";
import { OneRmCalculator } from "@/components/OneRmCalculator";
import { estimate1RMFromSet, TEST_EXERCISE_NAMES } from "@/lib/strength";
import { testType } from "@/lib/tests";
import type { SetLog } from "@/lib/types";
import { addDays, formatDate, today } from "@/lib/utils";

const PACES = [
  { pct: 60, use: "Footing facile" },
  { pct: 70, use: "Endurance fondamentale" },
  { pct: 80, use: "Allure marathon / tempo" },
  { pct: 85, use: "Seuil" },
  { pct: 90, use: "Fractionné long (1000 m)" },
  { pct: 100, use: "VMA (30/30, 400 m)" },
  { pct: 105, use: "Fractionné court (200 m)" },
];

function pace(kmh: number) {
  const secPerKm = 3600 / kmh;
  return `${Math.floor(secPerKm / 60)}:${String(Math.round(secPerKm % 60)).padStart(2, "0")} /km`;
}

export default async function RecordsPage({ searchParams }: { searchParams: { erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("performance_tests").select("*").eq("user_id", user.id).order("date");
  const rows = (data ?? []) as TestRow[];


  // 1RM : tests enregistrés + estimations à partir des séries notées (12 semaines)
  const { data: hist } = await supabase
    .from("session_exercises")
    .select("custom_name, set_logs, exercises(name), workout_sessions!inner(user_id, date)")
    .eq("workout_sessions.user_id", user.id)
    .gte("workout_sessions.date", addDays(today(), -84));
  type H = { custom_name: string | null; set_logs: SetLog[] | null; exercises: { name: string } | null; workout_sessions: { date: string } | null };
  const est = new Map<string, { value: number; date: string; set: string }>();
  for (const h of (hist ?? []) as unknown as H[]) {
    const name = h.exercises?.name ?? h.custom_name;
    if (!name) continue;
    for (const st of h.set_logs ?? []) {
      if (!st.done) continue;
      const e = estimate1RMFromSet(Number(st.load), Number(st.reps), st.rpe ? Number(st.rpe) : null);
      if (!e) continue;
      const cur = est.get(name);
      if (!cur || e > cur.value)
        est.set(name, { value: Math.round(e * 2) / 2, date: h.workout_sessions?.date ?? "", set: `${st.load} kg × ${st.reps}${st.rpe ? ` @ RPE ${st.rpe}` : ""}` });
    }
  }
  const tested = new Map<string, number>();
  for (const r of rows) {
    if (testType(r.test_type).kind !== "kg" || !TEST_EXERCISE_NAMES[r.test_type]) continue;
    tested.set(testType(r.test_type).label.replace(" 1RM", ""), Number(r.value)); // trié par date : le dernier gagne
  }
  const known = [
    ...Array.from(tested.entries()).map(([label, value]) => ({ label: `${label} (test)`, value })),
    ...Array.from(est.entries()).map(([label, v]) => ({ label: `${label} (estimé)`, value: v.value })),
  ];
  const vmaRows = rows.filter((r) => r.test_type === "vma");
  const vma = vmaRows.length ? Number(vmaRows[vmaRows.length - 1].value) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Records & tests</h1>
        <p className="text-sm text-zinc-400">Tes 1RM, chronos, tests physiques et leur progression.</p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <Link href="/records/profil" className="card flex items-center justify-between gap-4 transition hover:border-arrow-500">
        <div>
          <h2 className="card-title">🕸️ Mon profil athlétique</h2>
          <p className="text-sm text-zinc-400">Toile de compétences : force, endurance, vitesse, explosivité, mobilité.</p>
        </div>
        <span className="text-arrow-400">→</span>
      </Link>

      <OneRmCalculator known={known} />

      {est.size > 0 && (
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="card-title">Mes 1RM estimés (12 dernières semaines)</h2>
            <Link href="/records/progression" className="text-sm text-arrow-400 hover:underline">📈 Progression par exercice →</Link>
          </div>
          <p className="text-sm text-zinc-400">Calculés automatiquement à partir des séries que tu as cochées en séance (charge, reps et RPE).</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from(est.entries())
              .sort((x, y) => y[1].value - x[1].value)
              .map(([name, v]) => (
                <Link key={name} href={`/records/progression?ex=${encodeURIComponent(name)}`} className="rounded-lg border border-night-600 p-3 hover:border-arrow-500">
                  <p className="font-semibold">{name}</p>
                  <p className="font-display text-2xl font-bold text-arrow-400">{v.value} kg</p>
                  <p className="text-xs text-zinc-500">{v.set}{v.date ? ` · ${formatDate(v.date)}` : ""}</p>
                </Link>
              ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <RecordsBoard rows={rows} back="/records" />

        <aside className="space-y-6">
          <AddTestForm back="/records" />

          {vma != null && (
            <div className="card">
              <h2 className="card-title">Tes allures (VMA {vma} km/h)</h2>
              <table className="table mt-2">
                <tbody>
                  {PACES.map((p) => (
                    <tr key={p.pct}>
                      <td className="text-zinc-400">{p.pct} %</td>
                      <td className="font-semibold">{pace((vma * p.pct) / 100)}</td>
                      <td className="text-xs text-zinc-500">{p.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

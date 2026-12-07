import { AddTestForm, RecordsBoard, type TestRow } from "@/components/Records";
import { requireUser } from "@/lib/auth";
import { estimate1RM } from "@/lib/tests";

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

export default async function RecordsPage({ searchParams }: { searchParams: { charge?: string; reps?: string; erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("performance_tests").select("*").eq("user_id", user.id).order("date");
  const rows = (data ?? []) as TestRow[];

  const load = Number(String(searchParams.charge ?? "").replace(",", "."));
  const reps = Number(searchParams.reps);
  const oneRM = estimate1RM(load, reps);
  const vmaRows = rows.filter((r) => r.test_type === "vma");
  const vma = vmaRows.length ? Number(vmaRows[vmaRows.length - 1].value) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Records & tests</h1>
        <p className="text-sm text-zinc-400">Tes 1RM, chronos, tests physiques et leur progression.</p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <RecordsBoard rows={rows} back="/records" />

        <aside className="space-y-6">
          <AddTestForm back="/records" />

          <form action="/records" className="card space-y-3">
            <h2 className="card-title">Calculateur de 1RM</h2>
            <div className="grid grid-cols-2 gap-2">
              <input className="input" name="charge" inputMode="decimal" placeholder="Charge (kg)" defaultValue={searchParams.charge} />
              <input className="input" name="reps" inputMode="numeric" placeholder="Reps (1-12)" defaultValue={searchParams.reps} />
            </div>
            <button className="btn-ghost w-full">Estimer</button>
            {oneRM != null && (
              <div className="rounded-lg bg-night-950/60 p-3">
                <p className="text-sm text-zinc-400">1RM estimé</p>
                <p className="font-display text-3xl font-bold text-arrow-400">{Math.round(oneRM)} kg</p>
                <table className="table mt-2">
                  <tbody>
                    {[95, 90, 85, 80, 75, 70].map((p) => (
                      <tr key={p}><td className="text-zinc-400">{p} %</td><td className="font-semibold">{Math.round((oneRM * p) / 100 / 2.5) * 2.5} kg</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-zinc-500">Moyenne des formules d&apos;Epley et de Brzycki. C&apos;est une estimation, plus fiable sous 10 reps.</p>
          </form>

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

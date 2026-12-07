import Link from "next/link";
import { LineChart } from "@/components/LineChart";
import { requireUser } from "@/lib/auth";
import { exerciseStats, repMaxes, type HistRow } from "@/lib/progression";
import type { SetLog } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default async function ProgressionPage({ searchParams }: { searchParams: { ex?: string; u?: string } }) {
  const { supabase, user } = await requireUser();
  const who = searchParams.u ?? user.id;
  const { data } = await supabase
    .from("session_exercises")
    .select("session_id, custom_name, set_logs, exercises(name), workout_sessions!inner(user_id, date)")
    .eq("workout_sessions.user_id", who)
    .limit(2000);
  type R = { session_id: string; custom_name: string | null; set_logs: SetLog[] | null; exercises: { name: string } | null; workout_sessions: { date: string } | null };
  const all: HistRow[] = ((data ?? []) as unknown as R[])
    .filter((r) => (r.set_logs ?? []).some((s) => s.done))
    .map((r) => ({ name: r.exercises?.name ?? r.custom_name ?? "Exercice", date: r.workout_sessions?.date ?? "", session_id: r.session_id, set_logs: r.set_logs }));
  const names = Array.from(new Set(all.map((r) => r.name))).sort((a, b) => a.localeCompare(b, "fr"));
  const ex = searchParams.ex && names.includes(searchParams.ex) ? searchParams.ex : names[0];
  const rows = all.filter((r) => r.name === ex);
  const stats = exerciseStats(rows);
  const rm = repMaxes(rows);
  const bestE = stats.reduce<{ v: number; d: string } | null>((b, s) => (s.e1rm && (!b || s.e1rm > b.v) ? { v: s.e1rm, d: s.date } : b), null);
  const first = stats.find((s) => s.e1rm)?.e1rm ?? null;
  const q = (n: string) => `/records/progression?ex=${encodeURIComponent(n)}${searchParams.u ? `&u=${searchParams.u}` : ""}`;

  return (
    <div className="space-y-6">
      <Link href={searchParams.u ? `/athletes/${searchParams.u}` : "/records"} className="text-sm text-zinc-400 hover:text-white">← Retour</Link>
      <div>
        <h1 className="h1">Progression par exercice</h1>
        <p className="text-sm text-zinc-400">Calculée à partir des séries cochées en séance (charge, reps, RPE).</p>
      </div>
      {names.length === 0 ? (
        <p className="card text-sm text-zinc-400">Aucune série notée pour l&apos;instant. En séance, remplis « Reps » et « Kg fait » puis coche ✓.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
          <nav className="card max-h-[70vh] space-y-1 overflow-y-auto p-2">
            {names.map((n) => (
              <Link key={n} href={q(n)} className={`block rounded-md px-2.5 py-1.5 text-sm ${n === ex ? "bg-arrow-600 font-semibold" : "text-zinc-300 hover:bg-night-800"}`}>{n}</Link>
            ))}
          </nav>
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="card">
                <p className="label">🏆 Meilleur 1RM estimé</p>
                <p className="font-display text-3xl font-bold text-arrow-400">{bestE ? `${bestE.v} kg` : "—"}</p>
                {bestE && <p className="text-xs text-zinc-500">le {formatDate(bestE.d, { day: "numeric", month: "short", year: "numeric" })}</p>}
              </div>
              <div className="card">
                <p className="label">Progression</p>
                <p className="font-display text-3xl font-bold">{bestE && first ? `${bestE.v - first >= 0 ? "+" : ""}${Math.round((bestE.v - first) * 2) / 2} kg` : "—"}</p>
                <p className="text-xs text-zinc-500">depuis la 1re séance notée</p>
              </div>
              <div className="card">
                <p className="label">Séances</p>
                <p className="font-display text-3xl font-bold">{stats.length}</p>
                <p className="text-xs text-zinc-500">{stats.reduce((a, s) => a + s.sets, 0)} séries · {Math.round(stats.reduce((a, s) => a + s.tonnage, 0) / 1000)} t soulevées</p>
              </div>
            </div>
            <div className="card">
              <h2 className="card-title mb-2">1RM estimé</h2>
              {stats.filter((s) => s.e1rm).length >= 2 ? (
                <LineChart points={stats.filter((s) => s.e1rm).map((s) => ({ date: s.date, value: s.e1rm! }))} unit=" kg" />
              ) : (
                <p className="text-sm text-zinc-500">Il faut au moins 2 séances avec charge pour tracer la courbe.</p>
              )}
            </div>
            <div className="card">
              <h2 className="card-title mb-2">Volume (tonnage par séance)</h2>
              {stats.length >= 2 ? <LineChart points={stats.map((s) => ({ date: s.date, value: s.tonnage }))} unit=" kg" decimals={0} color="#8b5cf6" /> : <p className="text-sm text-zinc-500">—</p>}
            </div>
            <div className="card">
              <h2 className="card-title mb-2">Records de répétitions</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {rm.map((r) => (
                  <div key={r.reps} className="rounded-lg border border-night-600 p-2 text-center">
                    <p className="text-xs text-zinc-400">{r.reps} rep{r.reps > 1 ? "s" : ""}</p>
                    <p className="font-display text-xl font-bold">{r.best ? `${r.best.load}` : "—"}</p>
                    {r.best && <p className="text-[10px] text-zinc-500">{formatDate(r.best.date)}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireUser } from "@/lib/auth";
import { TEST_TYPES, formatTestValue, testType } from "@/lib/tests";
import { addDays, formatDate, today } from "@/lib/utils";
import { createGoal, deleteGoal, toggleGoal } from "./actions";

interface Goal {
  id: string;
  title: string;
  test_type: string | null;
  target_value: number | null;
  higher: boolean;
  deadline: string | null;
  achieved_at: string | null;
  created_at: string;
}

export default async function ObjectifsPage({ searchParams }: { searchParams: { u?: string; erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const who = searchParams.u ?? user.id;
  const [{ data: prof }, { data: g }, { data: t }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", who).maybeSingle(),
    supabase.from("goals").select("*").eq("user_id", who).order("created_at", { ascending: false }),
    supabase.from("performance_tests").select("test_type, value, date").eq("user_id", who).order("date"),
  ]);
  const goals = (g ?? []) as Goal[];
  const tests = (t ?? []) as { test_type: string; value: number; date: string }[];
  const active = goals.filter((x) => !x.achieved_at);
  const done = goals.filter((x) => x.achieved_at);
  const categories = Array.from(new Set(TEST_TYPES.filter((x) => x.slug !== "custom").map((x) => x.category)));

  /** Progression en % vers l'objectif : on part du premier résultat, on va vers la cible. */
  const progressOf = (goal: Goal) => {
    if (!goal.test_type || goal.target_value == null) return null;
    const list = tests.filter((x) => x.test_type === goal.test_type).map((x) => Number(x.value));
    if (!list.length) return { pct: 0, best: null as number | null };
    const best = goal.higher ? Math.max(...list) : Math.min(...list);
    const target = Number(goal.target_value);
    const start = list[0];
    let pct: number;
    if (goal.higher) pct = target > 0 ? (best / target) * 100 : 0;
    else pct = start === target ? 100 : ((start - best) / (start - target)) * 100;
    return { pct: Math.max(0, Math.min(100, Math.round(pct))), best };
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Objectifs{searchParams.u && prof?.full_name ? ` — ${prof.full_name}` : ""}</h1>
        <p className="text-sm text-zinc-400">Fixe des objectifs chiffrés : ils se valident tout seuls dès qu&apos;un résultat les atteint.</p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {active.length === 0 && <div className="card text-sm text-zinc-400">Aucun objectif en cours. Ajoute-en un à droite 👉</div>}
          {active.map((goal) => {
            const p = progressOf(goal);
            const tt = goal.test_type ? testType(goal.test_type) : null;
            const daysLeft = goal.deadline ? Math.round((Date.parse(goal.deadline) - Date.parse(today())) / 86400000) : null;
            return (
              <div key={goal.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-xl font-bold text-white">🎯 {goal.title}</p>
                    <p className="text-xs text-zinc-400">
                      {goal.deadline ? (daysLeft! >= 0 ? `Avant le ${formatDate(goal.deadline, { day: "numeric", month: "long", year: "numeric" })} · J-${daysLeft}` : `Date dépassée (${formatDate(goal.deadline)})`) : "Sans date limite"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {!goal.test_type && (
                      <form action={toggleGoal}>
                        <input type="hidden" name="id" value={goal.id} />
                        <input type="hidden" name="done" value="1" />
                        <button className="btn-primary text-sm">✓ Atteint</button>
                      </form>
                    )}
                    <form action={deleteGoal}>
                      <input type="hidden" name="id" value={goal.id} />
                      <ConfirmButton message="Supprimer cet objectif ?">Supprimer</ConfirmButton>
                    </form>
                  </div>
                </div>
                {p && tt && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-zinc-400">
                      <span>Meilleur : <span className="font-semibold text-white">{p.best != null ? formatTestValue(tt, p.best) : "pas encore de résultat"}</span></span>
                      <span>Objectif : {formatTestValue(tt, Number(goal.target_value))}</span>
                    </div>
                    <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${p.pct}%`, background: "linear-gradient(90deg, rgb(var(--a)), rgb(var(--b)))" }} />
                    </div>
                    <p className="mt-1 text-right text-xs text-zinc-500">{p.pct} %</p>
                  </div>
                )}
              </div>
            );
          })}

          {done.length > 0 && (
            <div className="card">
              <h2 className="card-title">🏆 Objectifs atteints</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {done.map((goal) => (
                  <li key={goal.id} className="flex items-center justify-between gap-2">
                    <span className="text-zinc-200">✅ {goal.title}</span>
                    <span className="text-xs text-zinc-500">{formatDate(goal.achieved_at!.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <form action={createGoal} className="card h-fit space-y-3">
          <h2 className="card-title">Nouvel objectif</h2>
          {searchParams.u && <input type="hidden" name="user_id" value={searchParams.u} />}
          <div>
            <label className="label" htmlFor="test_type">Test à atteindre</label>
            <select id="test_type" name="test_type" className="input" defaultValue="">
              <option value="">— Objectif libre (sans test) —</option>
              {categories.map((c) => (
                <optgroup key={c} label={c}>
                  {TEST_TYPES.filter((x) => x.category === c && x.slug !== "custom").map((x) => (
                    <option key={x.slug} value={x.slug}>{x.label}{x.unit ? ` (${x.unit})` : ""}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="target">Valeur visée</label>
            <input id="target" name="target" className="input" placeholder="ex : 100 (kg), 24:30 (temps), 17,5 (km/h)" />
          </div>
          <div>
            <label className="label" htmlFor="title">Nom (facultatif pour un test)</label>
            <input id="title" name="title" className="input" placeholder="ex : Finir mon premier Hyrox" />
          </div>
          <div>
            <label className="label" htmlFor="deadline">Date limite</label>
            <input id="deadline" name="deadline" type="date" className="input" defaultValue={addDays(today(), 90)} />
          </div>
          <button className="btn-primary w-full">Ajouter l&apos;objectif</button>
          <p className="text-xs text-zinc-500">Les résultats se saisissent dans Records ou la batterie de tests : l&apos;objectif se valide tout seul.</p>
          <Link href="/records" className="block text-xs text-arrow-400 hover:underline">→ Aller dans Records</Link>
        </form>
      </div>
    </div>
  );
}

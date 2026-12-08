import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { AXES, NORMS, protocolOf } from "@/lib/radar";
import { testType } from "@/lib/tests";
import { today } from "@/lib/utils";
import { planBattery, saveBattery } from "../actions";

const PRESETS: Record<string, { label: string; desc: string; tests: string[] }> = {
  rapide: {
    label: "Batterie express (30 min)",
    desc: "1 test par qualité, faisable en une séance sans matériel lourd.",
    tests: ["max_pushups", "demi_cooper", "sprint_20", "cmj", "sit_reach"],
  },
  complete: {
    label: "Batterie complète",
    desc: "Tous les tests de la toile de compétences, à répartir sur 2-3 séances.",
    tests: NORMS.map((n) => n.test),
  },
  terrain: {
    label: "Sports collectifs / raquette",
    desc: "Vitesse, agilité, détente et endurance intermittente.",
    tests: ["sprint_10", "sprint_20", "t_test", "cmj", "broad_jump", "demi_cooper", "knee_wall"],
  },
  muscu: {
    label: "Salle de musculation",
    desc: "1RM (ou estimations), tractions et pompes, mobilité.",
    tests: ["1rm_back_squat", "1rm_deadlift", "1rm_bench", "max_pullups", "max_pushups", "sit_reach", "back_scratch"],
  },
};

export default async function BatteriePage({ searchParams }: { searchParams: { u?: string; p?: string; erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const who = searchParams.u ?? user.id;
  const preset = PRESETS[searchParams.p ?? ""] ? searchParams.p! : "rapide";
  const tests = PRESETS[preset].tests;
  const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", who).maybeSingle();
  const { data: last } = await supabase.from("performance_tests").select("test_type, value, date").eq("user_id", who).in("test_type", tests).order("date", { ascending: false });
  const lastOf = new Map<string, { value: number; date: string }>();
  for (const t of (last ?? []) as { test_type: string; value: number; date: string }[]) if (!lastOf.has(t.test_type)) lastOf.set(t.test_type, t);
  const back = `/records/batterie?p=${preset}${searchParams.u ? `&u=${searchParams.u}` : ""}`;

  return (
    <div className="space-y-6">
      <Link href={`/records/profil${searchParams.u ? `?u=${searchParams.u}` : ""}`} className="text-sm text-zinc-400 hover:text-white">← Profil athlétique</Link>
      <div>
        <h1 className="h1">Batterie de tests{searchParams.u && prof?.full_name ? ` — ${prof.full_name}` : ""}</h1>
        <p className="text-sm text-zinc-400">Saisis tous les résultats d&apos;un coup : ils vont dans Records et mettent à jour la toile de compétences.</p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(PRESETS).map(([k, p]) => (
          <Link
            key={k}
            href={`/records/batterie?p=${k}${searchParams.u ? `&u=${searchParams.u}` : ""}`}
            className={`rounded-xl border px-4 py-3 text-sm transition ${k === preset ? "border-arrow-500 bg-arrow-600/20" : "border-white/10 bg-white/5 hover:border-white/30"}`}
          >
            <span className="block font-semibold text-white">{p.label}</span>
            <span className="text-xs text-zinc-400">{p.desc}</span>
          </Link>
        ))}
      </div>

      <form action={planBattery} className="card flex flex-wrap items-end gap-3">
        <input type="hidden" name="preset" value={preset} />
        <input type="hidden" name="tests" value={tests.join(",")} />
        {searchParams.u && <input type="hidden" name="user_id" value={searchParams.u} />}
        <div>
          <label className="label" htmlFor="plan_date">Planifier cette batterie le</label>
          <input id="plan_date" name="date" type="date" defaultValue={today()} className="input" />
        </div>
        <button className="btn-ghost">📅 Ajouter au calendrier</button>
        <p className="w-full text-xs text-zinc-500">Crée une séance « Tests de début de saison » avec un exercice par test. Les résultats se saisissent ensuite ici.</p>
      </form>

      <form action={saveBattery} className="space-y-4">
        <input type="hidden" name="back" value={back} />
        {searchParams.u && <input type="hidden" name="user_id" value={searchParams.u} />}
        <div className="card flex flex-wrap items-end gap-4">
          <div>
            <label className="label" htmlFor="date">Date des tests</label>
            <input id="date" name="date" type="date" defaultValue={today()} className="input" />
          </div>
          <p className="text-xs text-zinc-500">Laisse vide un test que tu n&apos;as pas fait. Temps : 21:30 ou 3,15 (secondes).</p>
        </div>

        {AXES.map((ax) => {
          const list = tests.filter((t) => NORMS.find((n) => n.test === t)?.axis === ax.slug);
          if (!list.length) return null;
          return (
            <div key={ax.slug} className="card" style={{ borderTop: `3px solid ${ax.color}` }}>
              <h2 className="font-display text-lg font-bold" style={{ color: ax.color }}>{ax.label}</h2>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {list.map((t) => {
                  const tt = testType(t);
                  const prev = lastOf.get(t);
                  return (
                    <div key={t}>
                      <label className="label" htmlFor={`t_${t}`}>
                        {tt.label} {tt.unit && <span className="text-zinc-500">({tt.unit})</span>}
                      </label>
                      <input id={`t_${t}`} name={`t_${t}`} className="input" inputMode="decimal" placeholder={prev ? `Dernier : ${prev.value}` : tt.kind === "time" ? "mm:ss" : "Résultat"} />
                      <p className="mt-1 text-xs text-zinc-500">{protocolOf(t)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="flex justify-end">
          <button className="btn-primary">💾 Enregistrer les résultats</button>
        </div>
      </form>
    </div>
  );
}

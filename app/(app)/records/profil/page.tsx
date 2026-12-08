import { PrintButton } from "@/components/PrintButton";
import Link from "next/link";
import { AddTestForm } from "@/components/Records";
import { RadarChart } from "@/components/RadarChart";
import { requireUser } from "@/lib/auth";
import { myPeople } from "@/lib/people";
import { AXES, computeRadar, levelOf, protocolOf, workDistribution, type TestValue, type WorkRow } from "@/lib/radar";
import { estimate1RMFromSet, TEST_EXERCISE_NAMES } from "@/lib/strength";
import { formatTestValue, testType } from "@/lib/tests";
import { goalForAxis, recommendFor, type CatEx } from "@/lib/generator";
import type { SetLog } from "@/lib/types";
import { addDays, formatDate, today } from "@/lib/utils";

export default async function ProfilAthletiquePage({ searchParams }: { searchParams: { u?: string; mode?: string; erreur?: string; ok?: string; vs?: string } }) {
  const { supabase, user, isStaff } = await requireUser();
  const who = searchParams.u ?? user.id;
  const mode = searchParams.mode === "tests" ? "tests" : "seances";
  const withSessions = mode === "seances";
  const qs = (m: string) => `/records/profil?mode=${m}${searchParams.u ? `&u=${searchParams.u}` : ""}${searchParams.vs ? `&vs=${encodeURIComponent(searchParams.vs)}` : ""}`;
  const back = qs(mode);
  const since = addDays(today(), -56);

  const [{ data: prof }, { data: body }, { data: tests }, { data: hist }, { data: sess }, { data: cat }] = await Promise.all([
    supabase.from("profiles").select("full_name, sex, level").eq("id", who).maybeSingle(),
    supabase.from("body_measurements").select("weight_kg, date").eq("user_id", who).not("weight_kg", "is", null).order("date", { ascending: false }).limit(1),
    supabase.from("performance_tests").select("test_type, value, date").eq("user_id", who),
    supabase
      .from("session_exercises")
      .select("session_id, custom_name, quality, sets, load, set_logs, exercises(name), workout_sessions!inner(user_id, date, status)")
      .eq("workout_sessions.user_id", who)
      .gte("workout_sessions.date", addDays(today(), -84)),
    supabase.from("workout_sessions").select("id, sport, duration_min").eq("user_id", who).eq("status", "faite").gte("date", since),
    supabase.from("exercises").select("id,name,sports,level,primary_muscles,equipment"),
  ]);

  // 1RM estimés depuis les séries notées → même code que les tests correspondants
  const nameToTest = new Map<string, string>();
  for (const [slug, names] of Object.entries(TEST_EXERCISE_NAMES)) for (const n of names) nameToTest.set(n, slug);
  const est = new Map<string, TestValue>();
  const bump = (slug: string, value: number, date: string) => {
    const cur = est.get(slug);
    if (!cur || value > cur.value) est.set(slug, { test_type: slug, value, date, estimated: true });
  };
  type H = {
    session_id: string; custom_name: string | null; quality: string | null; sets: number | null; load: string | null;
    set_logs: SetLog[] | null; exercises: { name: string } | null; workout_sessions: { date: string; status: string } | null;
  };
  const rows = (hist ?? []) as unknown as H[];
  const work: WorkRow[] = [];
  const sessionsWithEx = new Set<string>();
  for (const h of rows) {
    const name = (h.exercises?.name ?? h.custom_name ?? "").trim();
    const lower = name.toLowerCase();
    const date = h.workout_sessions?.date ?? today();
    const done = (h.set_logs ?? []).filter((st) => st.done);
    // 1RM estimés
    const slug = nameToTest.get(lower);
    for (const st of done) {
      if (slug) {
        const e = estimate1RMFromSet(Number(st.load), Number(st.reps), st.rpe ? Number(st.rpe) : null);
        if (e) bump(slug, Math.round(e * 2) / 2, date);
      }
      // max de reps au poids du corps (tractions / pompes)
      const reps = Number(st.reps);
      const bodyweight = !st.load || Number(st.load) === 0;
      if (bodyweight && reps > 0) {
        if (/traction|pull-up|pull up/.test(lower) && !/assist|élastique/.test(lower)) bump("max_pullups", reps, date);
        else if (/^pompes?\b|push-up/.test(lower) && !/genoux|incliné/.test(lower)) bump("max_pushups", reps, date);
      }
    }
    // travail effectué (8 semaines, séances faites)
    if (date >= since && h.workout_sessions?.status === "faite") {
      sessionsWithEx.add(h.session_id);
      const sets = done.length || h.sets || 0;
      if (sets) work.push({ quality: h.quality, name, sets, hasLoad: done.some((st) => Number(st.load) > 0) || !!(h.load && /\d/.test(h.load)) });
    }
  }
  const dist = workDistribution(
    work,
    ((sess ?? []) as { id: string; sport: string | null; duration_min: number | null }[]).filter((x) => !sessionsWithEx.has(x.id))
  );
  const maxPct = Math.max(1, ...Object.values(dist.pct));

  const values: TestValue[] = [
    ...((tests ?? []) as { test_type: string; value: number; date: string }[]).map((t) => ({ ...t, value: Number(t.value) })),
    ...(withSessions ? Array.from(est.values()) : []),
  ];
  const weight = body?.[0]?.weight_kg ? Number(body[0].weight_kg) : null;
  const r = computeRadar(values, prof?.sex ?? null, weight);

  // ---------- Comparaison (coach) : un autre athlète, un groupe ou tous ses athlètes ----------
  const people = await myPeople(supabase, user.id, isStaff);
  let compare: { label: string; values: (number | null)[] } | null = null;
  if (isStaff && searchParams.vs) {
    let ids: string[] = [];
    let label = "";
    if (searchParams.vs === "tous") {
      ids = people.athletes.map((a) => a.id);
      label = "Moyenne de mes athlètes";
    } else if (searchParams.vs.startsWith("g:")) {
      const gid = searchParams.vs.slice(2);
      const { data: gm } = await supabase.from("group_members").select("athlete_id").eq("group_id", gid);
      ids = ((gm ?? []) as { athlete_id: string }[]).map((m) => m.athlete_id);
      label = `Moyenne du groupe ${people.groups.find((g) => g.id === gid)?.name ?? ""}`;
    } else {
      ids = [searchParams.vs];
      label = people.athletes.find((a) => a.id === searchParams.vs)?.full_name ?? "Athlète";
    }
    ids = ids.filter((id) => id !== who);
    if (ids.length) {
      const [{ data: ps }, { data: ts }, { data: bs }] = await Promise.all([
        supabase.from("profiles").select("id, sex").in("id", ids),
        supabase.from("performance_tests").select("user_id, test_type, value, date").in("user_id", ids),
        supabase.from("body_measurements").select("user_id, weight_kg, date").in("user_id", ids).not("weight_kg", "is", null).order("date", { ascending: false }),
      ]);
      const sums = AXES.map(() => ({ s: 0, n: 0 }));
      for (const id of ids) {
        const sex = ((ps ?? []) as { id: string; sex: string | null }[]).find((p) => p.id === id)?.sex ?? null;
        const w = ((bs ?? []) as { user_id: string; weight_kg: number }[]).find((b) => b.user_id === id)?.weight_kg ?? null;
        const vals = ((ts ?? []) as { user_id: string; test_type: string; value: number; date: string }[])
          .filter((t) => t.user_id === id)
          .map((t) => ({ test_type: t.test_type, value: Number(t.value), date: t.date }));
        computeRadar(vals, sex, w ? Number(w) : null).axes.forEach((a, i) => {
          if (a.score != null) {
            sums[i].s += a.score;
            sums[i].n++;
          }
        });
      }
      compare = { label: ids.length > 1 ? `${label} (${ids.length})` : label, values: sums.map((x) => (x.n ? Math.round(x.s / x.n) : null)) };
    }
  }

  const current = r.axes.map((a) => a.score);
  const hasPrev = r.axes.some((a) => a.prev != null && a.prev !== a.score);
  const scored = r.axes.filter((a) => a.score != null);
  const global = scored.length ? Math.round(scored.reduce((s, a) => s + (a.score ?? 0), 0) / scored.length) : null;
  const sorted = [...scored].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const best = sorted[0];
  const worst = sorted.length > 1 ? sorted[sorted.length - 1] : null;
  const axisInfo = (slug: string) => AXES.find((x) => x.slug === slug)!;
  // Qualités à travailler : les 2 plus faibles sous 60/100
  const lvlSlug = ["debutant", "intermediaire", "confirme", "expert"].includes(prof?.level ?? "") ? (prof!.level as string) : "intermediaire";
  const weak = sorted.filter((a) => (a.score ?? 0) < 60).slice(-2).reverse();
  const recos = weak.map((a) => ({ axis: a.slug, score: a.score, list: recommendFor(a.slug, (cat ?? []) as CatEx[], lvlSlug, 5, (a.score ?? 0) + 7) }));

  return (
    <div className="space-y-6">
      <Link href={searchParams.u ? `/athletes/${searchParams.u}` : "/records"} className="text-sm text-zinc-400 hover:text-white">← Retour</Link>
      <div>
        <h1 className="h1">Profil athlétique{searchParams.u && prof?.full_name ? ` — ${prof.full_name}` : ""}</h1>
        <p className="text-sm text-zinc-400">Chaque qualité est notée de 0 à 100. 100 = très haut niveau amateur.</p>
        <div className="mt-2"><PrintButton /></div>
      </div>

      {searchParams.ok && <p className="rounded-lg border border-emerald-600/40 bg-emerald-600/10 p-3 text-sm text-emerald-300">{searchParams.ok}</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      {isStaff && (people.athletes.length > 0 || people.groups.length > 0) && (
        <form action="/records/profil" className="flex flex-wrap items-center gap-2">
          {searchParams.u && <input type="hidden" name="u" value={searchParams.u} />}
          <input type="hidden" name="mode" value={mode} />
          <label htmlFor="vs" className="text-sm text-zinc-400">Comparer avec</label>
          <select id="vs" name="vs" defaultValue={searchParams.vs ?? ""} className="input w-auto">
            <option value="">— personne —</option>
            <option value="tous">Moyenne de tous mes athlètes</option>
            {people.groups.map((g) => <option key={g.id} value={`g:${g.id}`}>Moyenne du groupe {g.name}</option>)}
            {people.athletes.filter((a) => a.id !== who).map((a) => <option key={a.id} value={a.id}>{a.full_name ?? "Athlète"}</option>)}
          </select>
          <button className="btn-ghost text-sm">Comparer</button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl border border-white/10 bg-white/5 p-1 text-sm">
          <Link href={qs("tests")} className={`rounded-lg px-4 py-2 ${!withSessions ? "bg-arrow-600 font-semibold text-white" : "text-zinc-300 hover:text-white"}`}>Tests seulement</Link>
          <Link href={qs("seances")} className={`rounded-lg px-4 py-2 ${withSessions ? "bg-arrow-600 font-semibold text-white" : "text-zinc-300 hover:text-white"}`}>Tests + séances</Link>
        </div>
        <p className="text-xs text-zinc-500">
          {withSessions
            ? "Ajoute les 1RM estimés et les max de tractions / pompes notés en séance (12 semaines), plus la répartition de ton travail."
            : "Uniquement les tests saisis dans Records : idéal pour une vraie batterie de tests."}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="card">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="card-title">Toile de compétences</h2>
            {global != null && (
              <p className="text-sm text-zinc-400">Note globale : <span className="font-display text-2xl font-bold text-white">{global}</span>/100</p>
            )}
          </div>
          {scored.length === 0 ? (
            <p className="mt-6 text-sm text-zinc-400">Aucun test pour l&apos;instant. Ajoute au moins un résultat dans chaque qualité (à droite) pour voir ta toile se dessiner.</p>
          ) : (
            <>
              <div className="mt-2">
                <RadarChart
                  labels={AXES.map((a) => a.short)}
                  colors={AXES.map((a) => a.color)}
                  series={[
                    { values: current, color: "rgb(var(--a))", label: "Actuel", fill: true },
                    ...(hasPrev ? [{ values: r.axes.map((a) => a.prev ?? a.score), color: "#a1a1aa", label: "Tests précédents", dashed: true }] : []),
                    ...(compare ? [{ values: compare.values, color: "#facc15", label: compare.label }] : []),
                  ]}
                />
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs text-zinc-400">
                <span className="flex items-center gap-2"><span className="h-0.5 w-5" style={{ background: "rgb(var(--a))" }} />Actuel</span>
                {hasPrev && <span className="flex items-center gap-2"><span className="h-0 w-5 border-t-2 border-dashed border-zinc-400" />Tests précédents</span>}
                {compare && <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-yellow-400" />{compare.label}</span>}
              </div>
              {compare && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-zinc-500"><th className="py-1">Qualité</th><th>{searchParams.u ? prof?.full_name ?? "Athlète" : "Moi"}</th><th>{compare.label}</th><th>Écart</th></tr></thead>
                    <tbody>
                      {AXES.map((a, i) => {
                        const me = current[i];
                        const o = compare!.values[i];
                        const d = me != null && o != null ? me - o : null;
                        return (
                          <tr key={a.slug} className="border-t border-white/5">
                            <td className="py-1.5" style={{ color: a.color }}>{a.label}</td>
                            <td className="text-white">{me ?? "—"}</td>
                            <td className="text-yellow-300">{o ?? "—"}</td>
                            <td className={d == null ? "text-zinc-500" : d >= 0 ? "text-emerald-400" : "text-arrow-400"}>{d == null ? "—" : d > 0 ? `+${d}` : d}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {best && (
                <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                  <p className="rounded-lg bg-emerald-500/10 p-3"><span className="text-emerald-400">Point fort :</span> {axisInfo(best.slug).label} ({best.score})</p>
                  {worst && worst.slug !== best.slug && (
                    <p className="rounded-lg bg-arrow-500/10 p-3"><span className="text-arrow-400">À travailler :</span> {axisInfo(worst.slug).label} ({worst.score})</p>
                  )}
                </div>
              )}
            </>
          )}
          {(r.usedDefaultSex || r.usedDefaultWeight) && (
            <p className="mt-4 text-xs text-zinc-500">
              {r.usedDefaultSex && "Sexe non renseigné dans le profil : barème homme utilisé. "}
              {r.usedDefaultWeight && "Poids non renseigné (page Corps) : 75 kg (homme) / 62 kg (femme) utilisés pour les charges."}
            </p>
          )}
        </div>

        <div className="space-y-4">
          <Link href={`/records/batterie${searchParams.u ? `?u=${searchParams.u}` : ""}`} className="card flex items-center justify-between gap-3 transition hover:border-arrow-500">
            <span>
              <span className="block font-semibold text-white">📋 Batterie de tests</span>
              <span className="text-xs text-zinc-400">Saisir tous les résultats d&apos;une séance de tests d&apos;un coup</span>
            </span>
            <span className="text-arrow-400">→</span>
          </Link>
          <AddTestForm userId={searchParams.u} back={back} />
          {withSessions && <p className="text-xs text-zinc-500">Les résultats tirés de tes séances sont marqués « estimé ».</p>}
        </div>
      </div>

      {withSessions && (
        <div className="card">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="card-title">Ce que tu as travaillé (8 semaines)</h2>
            <p className="text-xs text-zinc-500">{dist.sum} séries de travail · séances « faites » uniquement</p>
          </div>
          {dist.sum === 0 ? (
            <p className="mt-4 text-sm text-zinc-400">Pas encore de séance faite sur les 8 dernières semaines. Coche tes séries en séance (ou passe la séance en « faite ») pour voir la répartition.</p>
          ) : (
            <div className="mt-2 grid items-center gap-6 lg:grid-cols-[1.3fr_1fr]">
              <RadarChart
                labels={AXES.map((a) => a.short)}
                colors={AXES.map((a) => a.color)}
                valueLabels={AXES.map((a) => `${dist.pct[a.slug]} %`)}
                series={[{ values: AXES.map((a) => Math.round((dist.pct[a.slug] / maxPct) * 100)), color: "#38bdf8", label: "Travail", fill: true }]}
              />
              <div className="space-y-3">
                {AXES.map((a) => {
                  const lvl = r.axes.find((x) => x.slug === a.slug)?.score;
                  return (
                    <div key={a.slug}>
                      <div className="flex justify-between text-sm">
                        <span style={{ color: a.color }}>{a.label}</span>
                        <span className="text-zinc-300">{dist.pct[a.slug]} % <span className="text-xs text-zinc-500">({dist.totals[a.slug]} séries)</span></span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full" style={{ width: `${dist.pct[a.slug]}%`, background: a.color }} />
                      </div>
                      {lvl != null && lvl < 50 && dist.pct[a.slug] < 10 && (
                        <p className="mt-1 text-xs text-amber-400">Niveau {lvl}/100 et seulement {dist.pct[a.slug]} % du travail : à intégrer plus souvent.</p>
                      )}
                    </div>
                  );
                })}
                <p className="text-xs text-zinc-500">La qualité choisie sur chaque exercice (force, vitesse, pliométrie…) est utilisée ; sinon elle est devinée d&apos;après le nom. Footings et vélo sans détail : 5 min ≈ 1 série.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {recos.length > 0 && (
        <div className="card">
          <h2 className="card-title">🎯 À travailler en priorité</h2>
          <p className="text-sm text-zinc-400">Exercices du catalogue choisis pour tes qualités les plus faibles.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {recos.map((rc) => {
              const info = axisInfo(rc.axis);
              return (
                <div key={rc.axis} className="rounded-2xl border border-white/10 bg-white/5 p-4" style={{ borderLeft: `3px solid ${info.color}` }}>
                  <p className="font-display text-lg font-bold" style={{ color: info.color }}>{info.label} <span className="text-sm font-normal text-zinc-400">· {rc.score}/100</span></p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {rc.list.map((e) => (
                      <li key={e.id}><Link href={`/catalogue/${e.id}`} className="text-zinc-200 hover:text-white hover:underline">• {e.name}</Link></li>
                    ))}
                  </ul>
                  <Link
                    href={`/seances/generer?go=1&goal=${goalForAxis(rc.axis)}&focus=full&duration=45${searchParams.u ? `&for=${searchParams.u}` : ""}`}
                    className="btn-ghost mt-3 inline-flex text-sm"
                  >
                    ⚡ Générer une séance {info.short.toLowerCase()}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {r.axes.map((a) => {
          const info = axisInfo(a.slug);
          const lvl = a.score != null ? levelOf(a.score) : null;
          return (
            <div key={a.slug} className="card" style={{ borderTop: `3px solid ${info.color}` }}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-bold" style={{ color: info.color }}>{info.label}</h2>
                {a.score != null ? (
                  <p className="text-sm"><span className="font-display text-2xl font-bold text-white">{a.score}</span><span className="text-zinc-500">/100</span></p>
                ) : (
                  <span className="text-xs text-zinc-500">Pas encore testé</span>
                )}
              </div>
              <p className="text-xs text-zinc-400">{info.hint}{lvl && <> · <span className={lvl.cls}>{lvl.label}</span></>}</p>

              {a.tests.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {a.tests.map((t) => {
                    const diff = t.prevScore != null ? t.score - t.prevScore : null;
                    return (
                      <li key={t.test} className="text-sm">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-zinc-200">
                            {t.label}
                            {t.estimated && <span className="ml-1 rounded bg-white/10 px-1.5 text-[10px] text-zinc-400">estimé</span>}
                          </span>
                          <span className="shrink-0 font-semibold text-white">
                            {formatTestValue(testType(t.test), t.value)}
                            {t.ratio != null && <span className="ml-1 text-xs font-normal text-zinc-400">(×{String(t.ratio).replace(".", ",")} PdC)</span>}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full" style={{ width: `${t.score}%`, background: info.color }} />
                          </div>
                          <span className="w-8 text-right text-xs text-zinc-400">{t.score}</span>
                          {diff != null && diff !== 0 && (
                            <span className={`w-9 text-right text-xs ${diff > 0 ? "text-emerald-400" : "text-arrow-400"}`}>{diff > 0 ? `+${diff}` : diff}</span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500">{formatDate(t.date)}</p>
                      </li>
                    );
                  })}
                </ul>
              )}

              {r.missing[a.slug].length > 0 && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-xs text-zinc-400 hover:text-white">
                    {a.tests.length ? "Autres tests possibles" : "Quels tests faire ?"} ({r.missing[a.slug].length})
                  </summary>
                  <ul className="mt-2 space-y-2">
                    {r.missing[a.slug].map((n) => (
                      <li key={n.test} className="rounded-lg bg-white/5 p-2">
                        <p className="font-semibold text-zinc-200">{testType(n.test).label}</p>
                        <p className="text-xs text-zinc-400">{protocolOf(n.test)}</p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

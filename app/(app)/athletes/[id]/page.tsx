import { PrintButton } from "@/components/PrintButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AcwrCard } from "@/components/AcwrCard";
import { Avatar } from "@/components/Avatar";
import { InjuryPanel, type Injury } from "@/components/InjuryPanel";
import { WELLNESS_ITEMS, wellnessColor, wellnessScore, type Wellness } from "@/lib/load";
import { CoachNotes } from "@/components/CoachNotes";
import { HEALTH_FIELDS, levelLabel, qaapAlerts } from "@/lib/health";
import { AddTestForm, RecordsBoard, type TestRow } from "@/components/Records";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LineChart } from "@/components/LineChart";
import { requireStaff } from "@/lib/auth";
import { SPORTS, sportLabel, statusInfo } from "@/lib/constants";
import { ageFrom, computeTargets, GOAL_LABELS } from "@/lib/nutrition";
import type { AthleteHealth, CoachNote, NutritionProfile, Profile, WorkoutSession } from "@/lib/types";
import { addDays, formatDate, formatMinutes, today } from "@/lib/utils";
import { programSession, removeAthlete } from "../actions";

export default async function AthletePage({ params }: { params: { id: string } }) {
  const { supabase, user } = await requireStaff();
  const { data: p } = await supabase.from("profiles").select("*").eq("id", params.id).maybeSingle();
  if (!p || p.id === user.id) notFound();
  const athlete = p as Profile;
  const t = today();

  const [{ data: sess }, { data: weights }, { data: sleep }, { data: food }, { data: np }, { data: groups }] = await Promise.all([
    supabase.from("workout_sessions").select("*").eq("user_id", athlete.id).gte("date", addDays(t, -56)).order("date", { ascending: false }),
    supabase.from("body_measurements").select("date, weight_kg, body_fat_pct").eq("user_id", athlete.id).order("date"),
    supabase.from("sleep_logs").select("date, duration_min, quality").eq("user_id", athlete.id).gte("date", addDays(t, -13)).order("date", { ascending: false }),
    supabase.from("food_logs").select("date, kcal, protein").eq("user_id", athlete.id).gte("date", addDays(t, -6)),
    supabase.from("nutrition_profiles").select("*").eq("user_id", athlete.id).maybeSingle(),
    supabase.from("group_members").select("training_groups(id, name)").eq("athlete_id", athlete.id),
  ]);

  const { data: hd } = await supabase.from("health_daily").select("date, steps, resting_hr, hrv, glucose_avg, glucose_tir").eq("user_id", athlete.id).gte("date", addDays(t, -13));
  const health = (hd ?? []) as { date: string; steps: number | null; resting_hr: number | null; hrv: number | null; glucose_avg: number | null; glucose_tir: number | null }[];
  const hAvg = (k: "steps" | "resting_hr" | "hrv" | "glucose_avg" | "glucose_tir", from: string, to: string) => {
    const v = health.filter((h) => h.date >= from && h.date <= to && h[k] != null).map((h) => Number(h[k]));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const wk = addDays(t, -6);
  const pw = addDays(t, -13);
  const pwEnd = addDays(t, -7);
  const rhrNow = hAvg("resting_hr", wk, t);
  const rhrBefore = hAvg("resting_hr", pw, pwEnd);
  const hrvNow = hAvg("hrv", wk, t);
  const hrvBefore = hAvg("hrv", pw, pwEnd);
  const stepsNow = hAvg("steps", wk, t);
  const gluNow = hAvg("glucose_avg", wk, t);
  const tirNow = hAvg("glucose_tir", wk, t);
  const { data: pt } = await supabase.from("performance_tests").select("*").eq("user_id", athlete.id).order("date");
  const { data: nt } = await supabase.from("coach_notes").select("*").eq("athlete_id", athlete.id).eq("coach_id", user.id).order("created_at", { ascending: false });
  const sessions = (sess ?? []) as WorkoutSession[];
  const upcoming = sessions.filter((s) => s.date >= t && s.status === "prevue").reverse();
  const past = sessions.filter((s) => s.date < t || s.status !== "prevue").slice(0, 12);
  const w = ((weights ?? []) as { date: string; weight_kg: number | null }[]).filter((r) => r.weight_kg != null).map((r) => ({ date: r.date, value: Number(r.weight_kg) }));
  const lastW = w.at(-1)?.value ?? null;
  const sleepRows = (sleep ?? []) as { date: string; duration_min: number | null; quality: number | null }[];
  const s7 = sleepRows.filter((r) => r.date >= addDays(t, -6) && r.duration_min != null).map((r) => r.duration_min as number);
  const avgSleep = s7.length ? Math.round(s7.reduce((a, b) => a + b, 0) / s7.length) : null;
  const foodRows = (food ?? []) as { date: string; kcal: number; protein: number }[];
  const targets = np ? computeTargets(athlete, np as NutritionProfile, lastW) : null;
  const kcalToday = foodRows.filter((f) => f.date === t).reduce((a, f) => a + Number(f.kcal), 0);
  const protToday = foodRows.filter((f) => f.date === t).reduce((a, f) => a + Number(f.protein), 0);
  const daysLogged = new Set(foodRows.map((f) => f.date)).size;
  const avgKcal = daysLogged ? Math.round(foodRows.reduce((a, f) => a + Number(f.kcal), 0) / daysLogged) : null;
  const groupList = ((groups ?? []) as unknown as { training_groups: { id: string; name: string } | null }[])
    .map((g) => g.training_groups)
    .filter((g): g is { id: string; name: string } => !!g);

  // Charge hebdomadaire sur 8 semaines (séances faites)
  const dow = (new Date(`${t}T12:00:00Z`).getUTCDay() + 6) % 7;
  const thisMonday = addDays(t, -dow);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(thisMonday, -7 * (7 - i));
    const end = addDays(start, 6);
    const done = sessions.filter((s) => s.status === "faite" && s.date >= start && s.date <= end);
    return { start, count: done.length, load: done.reduce((a, s) => a + (s.rpe && s.duration_min ? s.rpe * s.duration_min : 0), 0) };
  });
  const maxLoad = Math.max(1, ...weeks.map((x) => x.load));
  const age = ageFrom(athlete.birth_date);
  const { data: hrow } = await supabase.from("athlete_health").select("*").eq("user_id", athlete.id).maybeSingle();
  const med = (hrow ?? null) as AthleteHealth | null;
  const alerts = qaapAlerts(med?.qaap);
  const [{ data: wl }, { data: inj }] = await Promise.all([
    supabase.from("wellness_logs").select("*").eq("user_id", athlete.id).gte("date", addDays(t, -6)).order("date", { ascending: false }),
    supabase.from("injuries").select("*").eq("user_id", athlete.id).order("date_start", { ascending: false }),
  ]);
  const wellness = (wl ?? []) as Wellness[];

  return (
    <div className="space-y-6">
      <Link href="/athletes" className="text-sm text-zinc-400 hover:text-white">← Mes athlètes</Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar url={athlete.avatar_url} name={athlete.full_name} size={72} />
        <div>
          <h1 className="h1">{athlete.full_name}</h1>
          <p className="text-zinc-400">
            {[sportLabel(athlete.main_sport), levelLabel(athlete.level), age != null ? `${age} ans` : null, athlete.height_cm ? `${athlete.height_cm} cm` : null, athlete.phone, athlete.email]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {groupList.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {groupList.map((g) => <Link key={g.id} href={`/athletes/groupes/${g.id}`} className="chip hover:border-arrow-500">{g.name}</Link>)}
            </div>
          )}
        </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <PrintButton label="🖨️ Fiche PDF" />
          <Link href={`/messages/${athlete.id}`} className="btn-ghost">💬 Message</Link>
          <Link href={`/videos?u=${athlete.id}`} className="btn-ghost">🎥 Vidéos</Link>
          <Link href={`/sports/tennis?u=${athlete.id}`} className="btn-ghost">🎾 Tennis</Link>
          <Link href={`/sports/hyrox?u=${athlete.id}`} className="btn-ghost">🏃 Hyrox</Link>
          <Link href={`/records/profil?u=${athlete.id}`} className="btn-ghost">🕸️ Profil athlétique</Link>
          <Link href={`/rapport?u=${athlete.id}`} className="btn-ghost">📊 Rapport hebdo</Link>
          <Link href={`/objectifs?u=${athlete.id}`} className="btn-ghost">🎯 Objectifs</Link>
          <Link href={`/badges?u=${athlete.id}`} className="btn-ghost">🏅 Badges</Link>
          <Link href={`/records/batterie?u=${athlete.id}`} className="btn-ghost">📋 Batterie de tests</Link>
          <Link href={`/seances/generer?for=${athlete.id}`} className="btn-ghost">⚡ Générer une séance</Link>
        </div>
        <form action={removeAthlete}>
          <input type="hidden" name="athlete_id" value={athlete.id} />
          <ConfirmButton message={`Retirer ${athlete.full_name} de ton suivi ?`}>Retirer du suivi</ConfirmButton>
        </form>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <p className="label">Poids</p>
          <p className="font-display text-3xl font-bold">{lastW ? `${lastW.toFixed(1)} kg` : "—"}</p>
        </div>
        <div className="card">
          <p className="label">Sommeil moyen (7 j)</p>
          <p className={`font-display text-3xl font-bold ${avgSleep != null && avgSleep < 420 ? "text-arrow-400" : ""}`}>{formatMinutes(avgSleep)}</p>
        </div>
        <div className="card">
          <p className="label">Calories aujourd&apos;hui</p>
          <p className="font-display text-3xl font-bold">{Math.round(kcalToday)}{targets && <span className="text-lg text-zinc-500"> / {targets.kcal}</span>}</p>
          <p className="text-xs text-zinc-500">Protéines {Math.round(protToday)}{targets ? ` / ${targets.protein}` : ""} g</p>
        </div>
        <div className="card">
          <p className="label">Moyenne 7 j</p>
          <p className="font-display text-3xl font-bold">{avgKcal ?? "—"}<span className="text-lg text-zinc-500"> kcal</span></p>
          <p className="text-xs text-zinc-500">{np ? GOAL_LABELS[(np as NutritionProfile).goal] : "Profil nutrition non rempli"}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <AcwrCard sessions={sessions} today={t} />
            <div className="card">
              <h2 className="card-title mb-2">Forme du matin (7 j)</h2>
              {wellness.length === 0 ? (
                <p className="text-sm text-zinc-500">Pas encore de questionnaire rempli cette semaine.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {wellness.map((w) => {
                    const sc = wellnessScore(w);
                    return (
                      <li key={w.date} className="rounded-lg border border-night-700 px-2.5 py-1.5">
                        <div className="flex justify-between">
                          <span className="text-zinc-400">{formatDate(w.date, { weekday: "short", day: "numeric" })}</span>
                          <span className="font-semibold" style={{ color: wellnessColor(sc).color }}>{sc} %</span>
                        </div>
                        <p className="text-xs text-zinc-500">{WELLNESS_ITEMS.map((i) => `${i.label.split(" ")[0]} ${w[i.key] ?? "—"}`).join(" · ")}</p>
                        {w.pain && <p className="text-xs text-amber-300">Douleur : {w.pain}</p>}
                        {w.note && <p className="text-xs text-zinc-300">💬 {w.note}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card-title">Charge d&apos;entraînement (8 semaines)</h2>
              <Link href={`/records/progression?u=${athlete.id}`} className="text-sm text-arrow-400 hover:underline">📈 Progression par exercice</Link>
            </div>
            <div className="mt-4 flex h-40 items-end gap-2">
              {weeks.map((wk) => (
                <div key={wk.start} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] text-zinc-400">{wk.load || ""}</span>
                  <div className="w-full rounded-t-md bg-gradient-to-t from-violet-600 to-arrow-500" style={{ height: `${Math.max(2, (wk.load / maxLoad) * 110)}px` }} />
                  <span className="text-[10px] text-zinc-500">{formatDate(wk.start)}</span>
                  <span className="text-[10px] text-zinc-600">{wk.count} séance{wk.count > 1 ? "s" : ""}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-zinc-500">Charge = RPE × durée (UA) des séances marquées « faites ».</p>
          </div>

          <div className="card">
            <h2 className="card-title">Séances</h2>
            <h3 className="mt-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">À venir</h3>
            {upcoming.length === 0 ? <p className="mt-1 text-sm text-zinc-500">Aucune.</p> : (
              <ul className="mt-2 space-y-1.5">
                {upcoming.map((s) => (
                  <li key={s.id}>
                    <Link href={`/seances/${s.id}`} className="flex justify-between rounded-lg border border-night-600 bg-night-950/50 px-3 py-2 text-sm hover:border-arrow-500">
                      <span className="font-semibold">{s.title}</span>
                      <span className="text-zinc-400">{formatDate(s.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-zinc-500">Historique</h3>
            {past.length === 0 ? <p className="mt-1 text-sm text-zinc-500">Aucune séance.</p> : (
              <table className="table mt-2">
                <thead><tr><th>Date</th><th>Séance</th><th>Statut</th><th>RPE</th><th>Durée</th></tr></thead>
                <tbody>
                  {past.map((s) => (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap text-zinc-400">{formatDate(s.date)}</td>
                      <td><Link href={`/seances/${s.id}`} className="font-semibold hover:text-arrow-400">{s.title}</Link></td>
                      <td style={{ color: statusInfo(s.status).color }}>{statusInfo(s.status).label}</td>
                      <td>{s.rpe ?? "—"}</td>
                      <td>{s.duration_min ? `${s.duration_min} min` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <RecordsBoard rows={(pt ?? []) as TestRow[]} back={`/athletes/${athlete.id}`} compact />
          <details className="group">
            <summary className="btn-ghost cursor-pointer list-none">+ Ajouter un résultat de test pour {athlete.full_name?.split(" ")[0]}</summary>
            <div className="mt-3"><AddTestForm userId={athlete.id} back={`/athletes/${athlete.id}`} /></div>
          </details>

          <div className="card">
            <h2 className="card-title">Poids</h2>
            <div className="mt-4"><LineChart points={w.slice(-40)} unit="kg" /></div>
          </div>
        </div>

        <aside className="space-y-6">
          <InjuryPanel injuries={(inj ?? []) as Injury[]} userId={athlete.id} back={`/athletes/${athlete.id}`} />
          <div className={`card space-y-3 ${alerts.length || med?.pain_now ? "border-amber-500/60" : ""}`}>
            <h2 className="card-title">Fiche santé</h2>
            {!med ? (
              <p className="text-sm text-zinc-500">
                {athlete.onboarded_at ? "Fiche santé non partagée par l'athlète." : "L'athlète n'a pas encore rempli son questionnaire."}
              </p>
            ) : (
              <>
                {alerts.length > 0 ? (
                  <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-2.5 text-sm text-amber-200">
                    <p className="font-semibold">⚠️ Questionnaire d&apos;aptitude : {alerts.length} « oui »</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
                      {alerts.map((q) => <li key={q.key}>{q.text}</li>)}
                    </ul>
                    <p className="mt-1 text-xs">Avis médical conseillé avant un effort intense.</p>
                  </div>
                ) : (
                  <p className="text-sm text-emerald-400">✓ Aucun signal d&apos;alerte au questionnaire.</p>
                )}
                <dl className="space-y-2 text-sm">
                  {HEALTH_FIELDS.filter((f) => med[f.key]).map((f) => (
                    <div key={f.key}>
                      <dt className="text-xs uppercase tracking-wider text-zinc-500">{f.label}</dt>
                      <dd className={`whitespace-pre-wrap ${f.key === "pain_now" || f.key === "contraindications" ? "text-amber-200" : "text-zinc-200"}`}>{med[f.key]}</dd>
                    </div>
                  ))}
                  {med.other && (
                    <div>
                      <dt className="text-xs uppercase tracking-wider text-zinc-500">Autre</dt>
                      <dd className="whitespace-pre-wrap text-zinc-200">{med.other}</dd>
                    </div>
                  )}
                </dl>
                <p className="text-xs text-zinc-500">
                  {[
                    med.doctor_name ? `Médecin : ${med.doctor_name}` : null,
                    med.certificate_date ? `Certificat du ${formatDate(med.certificate_date, { day: "numeric", month: "short", year: "numeric" })}` : "Pas de date de certificat",
                    `Mis à jour le ${formatDate(med.updated_at.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </>
            )}
            {(athlete.emergency_name || athlete.emergency_phone) && (
              <p className="border-t border-night-700 pt-2 text-sm">
                🚨 Urgence : <span className="font-semibold">{athlete.emergency_name}</span>{" "}
                {athlete.emergency_phone && <a href={`tel:${athlete.emergency_phone}`} className="text-arrow-400">{athlete.emergency_phone}</a>}
              </p>
            )}
          </div>

          {(athlete.goals || athlete.experience_years || athlete.sessions_per_week || athlete.other_sports) && (
            <div className="card space-y-2 text-sm">
              <h2 className="card-title">Pratique & objectifs</h2>
              <p className="text-zinc-400">
                {[
                  athlete.experience_years ? `${athlete.experience_years} an(s) de pratique` : null,
                  athlete.sessions_per_week ? `${athlete.sessions_per_week} séances/sem` : null,
                  athlete.other_sports ? `Aussi : ${athlete.other_sports}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {athlete.goals && <p className="whitespace-pre-wrap text-zinc-200">🎯 {athlete.goals}</p>}
            </div>
          )}

          <form action={programSession} className="card space-y-3">
            <input type="hidden" name="athlete_id" value={athlete.id} />
            <h2 className="card-title">Programmer une séance</h2>
            <input className="input" name="title" placeholder="Ex : Force bas du corps" required />
            <div className="grid grid-cols-2 gap-2">
              <input className="input" name="date" type="date" defaultValue={t} required />
              <input className="input" name="duration_min" inputMode="numeric" placeholder="Durée (min)" />
            </div>
            <select className="input" name="sport" defaultValue={athlete.main_sport ?? ""}>
              <option value="">Sport…</option>
              {SPORTS.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
            </select>
            <button className="btn-primary w-full">Créer et ajouter les exercices</button>
            <p className="text-xs text-zinc-500">La séance apparaît directement dans le calendrier de {athlete.full_name?.split(" ")[0]}.</p>
          </form>

          {health.length > 0 && (
            <div className="card">
              <h2 className="card-title">Santé (7 j)</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-zinc-500">FC au repos</dt>
                  <dd className={`font-semibold ${rhrNow != null && rhrBefore != null && rhrNow - rhrBefore >= 5 ? "text-arrow-400" : ""}`}>
                    {rhrNow != null ? `${rhrNow.toFixed(0)} bpm` : "—"}
                    {rhrNow != null && rhrBefore != null && <span className="text-xs text-zinc-500"> ({rhrNow - rhrBefore >= 0 ? "+" : ""}{(rhrNow - rhrBefore).toFixed(1)})</span>}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">VFC</dt>
                  <dd className={`font-semibold ${hrvNow != null && hrvBefore != null && hrvNow < hrvBefore * 0.85 ? "text-arrow-400" : ""}`}>
                    {hrvNow != null ? `${hrvNow.toFixed(0)} ms` : "—"}
                    {hrvNow != null && hrvBefore != null && <span className="text-xs text-zinc-500"> ({hrvNow - hrvBefore >= 0 ? "+" : ""}{(hrvNow - hrvBefore).toFixed(0)})</span>}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Pas / jour</dt>
                  <dd className="font-semibold">{stepsNow != null ? Math.round(stepsNow).toLocaleString("fr-FR") : "—"}</dd>
                </div>
                {gluNow != null && (
                  <div>
                    <dt className="text-xs text-zinc-500">Glycémie moy.</dt>
                    <dd className="font-semibold">{gluNow.toFixed(0)} mg/dL{tirNow != null && <span className="text-xs text-zinc-500"> · {tirNow.toFixed(0)} % cible</span>}</dd>
                  </div>
                )}
              </dl>
              <p className="mt-2 text-xs text-zinc-500">En rouge : FC au repos en hausse ou VFC en baisse par rapport à la semaine précédente.</p>
            </div>
          )}

          <CoachNotes notes={(nt ?? []) as CoachNote[]} athleteId={athlete.id} back={`/athletes/${athlete.id}`} />

          <div className="card">
            <h2 className="card-title">Dernières nuits</h2>
            {sleepRows.length === 0 ? <p className="mt-2 text-sm text-zinc-500">Pas de données.</p> : (
              <ul className="mt-2 divide-y divide-night-700 text-sm">
                {sleepRows.slice(0, 7).map((r) => (
                  <li key={r.date} className="flex justify-between py-1.5">
                    <span className="text-zinc-400">{formatDate(r.date, { weekday: "short", day: "numeric" })}</span>
                    <span className="font-semibold">{formatMinutes(r.duration_min)}</span>
                    <span className="text-zinc-400">{r.quality ? "★".repeat(r.quality) : "—"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

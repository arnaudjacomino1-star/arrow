import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { requireStaff } from "@/lib/auth";
import { qaapAlerts } from "@/lib/health";
import { acwr, wellnessColor, wellnessScore, type Wellness } from "@/lib/load";
import { SPORTS, levelInfo, sportLabel } from "@/lib/constants";
import type { Profile, RosterMember, TrainingGroup, WorkoutSession } from "@/lib/types";
import { addDays, formatDate, formatMinutes, today } from "@/lib/utils";
import { addAthleteByEmail, createGroup } from "./actions";

export default async function AthletesPage({ searchParams }: { searchParams: { ok?: string; erreur?: string } }) {
  const { supabase, user, profile } = await requireStaff();
  const t = today();
  const dow = (new Date(`${t}T12:00:00Z`).getUTCDay() + 6) % 7;
  const weekStart = addDays(t, -dow);

  const { data: links } = await supabase.from("coach_athletes").select("athlete_id").eq("coach_id", user.id);
  const ids = (links ?? []).map((l: { athlete_id: string }) => l.athlete_id);

  const [{ data: profs }, { data: sess }, { data: weights }, { data: sleep }, { data: groups }] = await Promise.all([
    ids.length ? supabase.from("profiles").select("*").in("id", ids).order("full_name") : Promise.resolve({ data: [] }),
    ids.length
      ? supabase.from("workout_sessions").select("id,user_id,title,date,status,rpe,duration_min").in("user_id", ids).gte("date", addDays(t, -30)).order("date", { ascending: false })
      : Promise.resolve({ data: [] }),
    ids.length
      ? supabase.from("body_measurements").select("user_id,date,weight_kg").in("user_id", ids).not("weight_kg", "is", null).order("date", { ascending: false })
      : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("sleep_logs").select("user_id,duration_min").in("user_id", ids).gte("date", addDays(t, -6)) : Promise.resolve({ data: [] }),
    supabase.from("training_groups").select("*, group_members(count), group_roster(count)").eq("coach_id", user.id).order("name"),
  ]);
  const { data: rm } = await supabase.from("roster_members").select("*").eq("coach_id", user.id).order("full_name");
  const roster = (rm ?? []) as RosterMember[];
  const { data: hl } = ids.length ? await supabase.from("athlete_health").select("user_id, qaap, injuries, pain_now").in("user_id", ids) : { data: [] };
  const healthRows = (hl ?? []) as { user_id: string; qaap: Record<string, boolean>; injuries: string | null; pain_now: string | null }[];
  const healthFlag = (id: string) => {
    const h = healthRows.find((r) => r.user_id === id);
    return !!h && (qaapAlerts(h.qaap).length > 0 || !!h.pain_now);
  };

  const athletes = (profs ?? []) as Profile[];
  const sessions = (sess ?? []) as WorkoutSession[];
  const [{ data: wl }, { data: injs }] = ids.length
    ? await Promise.all([
        supabase.from("wellness_logs").select("*").in("user_id", ids).eq("date", t),
        supabase.from("injuries").select("user_id").in("user_id", ids).neq("status", "guerie"),
      ])
    : [{ data: [] }, { data: [] }];
  const wellRows = (wl ?? []) as (Wellness & { user_id: string })[];
  const injured = new Set(((injs ?? []) as { user_id: string }[]).map((i) => i.user_id));
  const weightRows = (weights ?? []) as { user_id: string; date: string; weight_kg: number }[];
  const sleepRows = (sleep ?? []) as { user_id: string; duration_min: number | null }[];
  const myGroups = (groups ?? []) as (TrainingGroup & { group_members: { count: number }[]; group_roster: { count: number }[] })[];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h1">Mes athlètes</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {athletes.length} athlète{athletes.length > 1 ? "s" : ""} suivi{athletes.length > 1 ? "s" : ""} ·{" "}
            <Link href="/athletes/alertes" className="text-arrow-400 hover:underline">🚨 Alertes du jour</Link> ·{" "}
            <Link href="/athletes/stats" className="text-arrow-400 hover:underline">📊 Stats de l&apos;équipe</Link> ·{" "}
            <Link href="/club" className="text-arrow-400 hover:underline">🏟️ Mon club</Link> ·{" "}
            <Link href="/programmes" className="text-arrow-400 hover:underline">📚 Programmes</Link>
          </p>
        </div>
        <div className="card flex items-center gap-4 py-3">
          <div>
            <p className="label mb-0">Mon code coach</p>
            <p className="text-xs text-zinc-500">À donner à tes athlètes (Profil → Rejoindre un coach)</p>
          </div>
          <span className="rounded-lg bg-night-950 px-3 py-1.5 font-display text-2xl font-bold tracking-[0.3em] text-arrow-400">{profile.invite_code ?? "—"}</span>
        </div>
      </div>

      {searchParams.ok && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">{searchParams.ok}</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <form action={addAthleteByEmail} className="card flex flex-wrap items-end gap-3">
        <div className="min-w-[240px] flex-1">
          <label className="label" htmlFor="email">Ajouter un athlète avec son email</label>
          <input className="input" id="email" name="email" type="email" required placeholder="athlete@email.fr" />
        </div>
        <button className="btn-primary">Ajouter</button>
        <p className="w-full text-xs text-zinc-500">L&apos;athlète doit d&apos;abord avoir créé son compte sur l&apos;appli.</p>
      </form>

      {athletes.length === 0 ? (
        <div className="card text-center text-zinc-400">
          Aucun athlète pour l&apos;instant. Ajoute-les par email ou donne-leur ton code coach.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {athletes.map((a) => {
            const mine = sessions.filter((s) => s.user_id === a.id);
            const week = mine.filter((s) => s.date >= weekStart && s.date <= addDays(weekStart, 6));
            const doneWeek = week.filter((s) => s.status === "faite");
            const load = doneWeek.reduce((x, s) => x + (s.rpe && s.duration_min ? s.rpe * s.duration_min : 0), 0);
            const lastDone = mine.find((s) => s.status === "faite");
            const next = [...mine].reverse().find((s) => s.status === "prevue" && s.date >= t);
            const w = weightRows.find((r) => r.user_id === a.id);
            const sl = sleepRows.filter((r) => r.user_id === a.id && r.duration_min != null).map((r) => r.duration_min as number);
            const avgSleep = sl.length ? Math.round(sl.reduce((x, y) => x + y, 0) / sl.length) : null;
            return (
              <Link key={a.id} href={`/athletes/${a.id}`} className="card group transition hover:-translate-y-0.5 hover:border-arrow-500/60">
                <div className="flex items-center gap-3">
                  <Avatar url={a.avatar_url} name={a.full_name} size={44} />
                  <div>
                    <h2 className="font-display text-xl font-bold uppercase tracking-wide group-hover:text-arrow-400">
                      {a.full_name}
                      {healthFlag(a.id) && <span title="Point santé à vérifier" className="ml-2 align-middle text-base">⚠️</span>}
                    </h2>
                    <p className="text-xs text-zinc-400">{sportLabel(a.main_sport) || "Sport non renseigné"}</p>
                  </div>
                </div>
                {(() => {
                  const w = wellRows.find((r) => r.user_id === a.id);
                  const sc = wellnessScore(w);
                  const ch = acwr(sessions.filter((x) => x.user_id === a.id), t);
                  return (
                    <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-full px-2 py-0.5 font-semibold" style={{ background: `${wellnessColor(sc).color}26`, color: wellnessColor(sc).color }}>
                        Forme {sc != null ? `${sc} %` : "?"}
                      </span>
                      <span className="rounded-full px-2 py-0.5 font-semibold" style={{ background: `${ch.zone.color}26`, color: ch.zone.color }}>
                        ACWR {ch.ratio ?? "—"}
                      </span>
                      {injured.has(a.id) && <span className="rounded-full bg-arrow-500/15 px-2 py-0.5 font-semibold text-arrow-400">🩹 Blessure</span>}
                      {w?.pain && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-300">Douleur : {w.pain}</span>}
                    </div>
                  );
                })()}
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-zinc-500">Cette semaine</dt>
                    <dd className="font-semibold">{doneWeek.length} / {week.filter((s) => s.status !== "annulee").length} séances</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-zinc-500">Charge (RPE × min)</dt>
                    <dd className="font-semibold">{load ? `${load} UA` : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-zinc-500">Poids</dt>
                    <dd className="font-semibold">{w ? `${Number(w.weight_kg).toFixed(1)} kg` : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-zinc-500">Sommeil (7 j)</dt>
                    <dd className={`font-semibold ${avgSleep != null && avgSleep < 420 ? "text-arrow-400" : ""}`}>{formatMinutes(avgSleep)}</dd>
                  </div>
                </dl>
                <p className="mt-4 border-t border-night-700 pt-3 text-xs text-zinc-400">
                  {next ? `Prochaine : ${next.title} (${formatDate(next.date)})` : "Aucune séance prévue"}
                  {lastDone && ` · Dernière faite : ${formatDate(lastDone.date)}`}
                </p>
              </Link>
            );
          })}
        </div>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase tracking-wide">Groupes</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {myGroups.map((g) => (
            <Link key={g.id} href={`/athletes/groupes/${g.id}`} className="card transition hover:border-arrow-500/60">
              <h3 className="font-display text-lg font-bold uppercase tracking-wide">{g.name}</h3>
              <p className="text-sm text-zinc-400">
                {(g.group_members?.[0]?.count ?? 0) + (g.group_roster?.[0]?.count ?? 0)} membre(s){g.sport ? ` · ${sportLabel(g.sport)}` : ""}
              </p>
              {g.description && <p className="mt-2 line-clamp-2 text-sm text-zinc-500">{g.description}</p>}
            </Link>
          ))}
          <form action={createGroup} className="card space-y-2">
            <h3 className="card-title">Nouveau groupe</h3>
            <input className="input" name="name" placeholder="Ex : Galaxie orange mercredi" required />
            <select className="input" name="sport" defaultValue="">
              <option value="">Sport…</option>
              {SPORTS.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
            </select>
            <input className="input" name="description" placeholder="Description (optionnel)" />
            <button className="btn-primary w-full">Créer le groupe</button>
          </form>
        </div>
      </section>

      {roster.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase tracking-wide">Élèves sans compte</h2>
          <div className="card">
            <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {roster.map((r) => {
                const lvl = r.level ? levelInfo(r.level) : null;
                return (
                  <li key={r.id}>
                    <Link href={`/athletes/eleves/${r.id}`} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-night-800">
                      <span className="h-2.5 w-2.5 rounded-full ring-1 ring-white/20" style={{ background: lvl?.color ?? "#4a2f80" }} />
                      <span className="font-semibold">{r.full_name}</span>
                      {lvl && <span className="text-xs text-zinc-500">{lvl.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-zinc-500">On les ajoute depuis la page d&apos;un groupe.</p>
          </div>
        </section>
      )}
    </div>
  );
}

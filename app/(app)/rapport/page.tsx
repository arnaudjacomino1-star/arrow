import { PrintButton } from "@/components/PrintButton";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sportLabel } from "@/lib/constants";
import { wellnessColor, wellnessScore, type Wellness } from "@/lib/load";
import { formatTestValue, testType } from "@/lib/tests";
import type { SetLog } from "@/lib/types";
import { addDays, formatDate, formatMinutes, isValidISODate, today } from "@/lib/utils";

const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

function Delta({ cur, prev, unit = "", invert = false }: { cur: number; prev: number; unit?: string; invert?: boolean }) {
  if (!prev && !cur) return null;
  const d = cur - prev;
  if (d === 0) return <span className="text-xs text-zinc-500">= semaine d&apos;avant</span>;
  const good = invert ? d < 0 : d > 0;
  return <span className={`text-xs ${good ? "text-emerald-400" : "text-arrow-400"}`}>{d > 0 ? "+" : ""}{Math.round(d * 10) / 10}{unit} vs semaine d&apos;avant</span>;
}

export default async function RapportPage({ searchParams }: { searchParams: { u?: string; w?: string } }) {
  const { supabase, user } = await requireUser();
  const who = searchParams.u ?? user.id;
  // Par défaut : la semaine en cours le dimanche, sinon la semaine précédente si on est lundi
  const def = new Date().getDay() === 1 ? addDays(mondayOf(today()), -7) : mondayOf(today());
  const start = isValidISODate(searchParams.w) ? mondayOf(searchParams.w) : def;
  const end = addDays(start, 6);
  const pStart = addDays(start, -7);
  const pEnd = addDays(start, -1);
  const link = (w: string) => `/rapport?w=${w}${searchParams.u ? `&u=${searchParams.u}` : ""}`;

  const [{ data: prof }, { data: sess }, { data: sets }, { data: tests }, { data: well }, { data: sleep }, { data: food }, { data: body }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", who).maybeSingle(),
    supabase.from("workout_sessions").select("id, title, date, status, sport, duration_min, rpe").eq("user_id", who).gte("date", pStart).lte("date", end).order("date"),
    supabase
      .from("session_exercises")
      .select("set_logs, workout_sessions!inner(user_id, date)")
      .eq("workout_sessions.user_id", who)
      .gte("workout_sessions.date", pStart)
      .lte("workout_sessions.date", end),
    supabase.from("performance_tests").select("test_type, value, date").eq("user_id", who).lte("date", end).order("date"),
    supabase.from("wellness_logs").select("*").eq("user_id", who).gte("date", pStart).lte("date", end),
    supabase.from("sleep_logs").select("date, duration_min, quality").eq("user_id", who).gte("date", pStart).lte("date", end),
    supabase.from("food_logs").select("date, kcal, protein").eq("user_id", who).gte("date", pStart).lte("date", end),
    supabase.from("body_measurements").select("date, weight_kg").eq("user_id", who).not("weight_kg", "is", null).lte("date", end).order("date", { ascending: false }).limit(30),
  ]);

  type S = { id: string; title: string; date: string; status: string; sport: string | null; duration_min: number | null; rpe: number | null };
  const all = (sess ?? []) as S[];
  const inW = (d: string) => d >= start && d <= end;
  const inP = (d: string) => d >= pStart && d <= pEnd;
  const week = all.filter((s) => inW(s.date));
  const done = week.filter((s) => s.status === "faite");
  const prevDone = all.filter((s) => inP(s.date) && s.status === "faite");
  const minutes = (l: S[]) => l.reduce((a, s) => a + (s.duration_min ?? 0), 0);
  const load = (l: S[]) => l.reduce((a, s) => a + (s.duration_min ?? 0) * (s.rpe ?? 0), 0);

  // Tonnage = somme reps × charge des séries cochées
  type X = { set_logs: SetLog[] | null; workout_sessions: { date: string } | null };
  const tonnage = (f: (d: string) => boolean) =>
    ((sets ?? []) as unknown as X[])
      .filter((x) => x.workout_sessions && f(x.workout_sessions.date))
      .reduce((a, x) => a + (x.set_logs ?? []).filter((l) => l.done).reduce((b, l) => b + (Number(l.reps) || 0) * (Number(l.load) || 0), 0), 0);
  const ton = Math.round(tonnage(inW));
  const prevTon = Math.round(tonnage(inP));

  // Records battus cette semaine
  const best = new Map<string, number>();
  const prs: { type: string; value: number; date: string; before: number }[] = [];
  for (const t of (tests ?? []) as { test_type: string; value: number; date: string }[]) {
    const v = Number(t.value);
    const hi = testType(t.test_type).higherIsBetter;
    const b = best.get(t.test_type);
    if (b != null && (hi ? v > b : v < b) && inW(t.date)) prs.push({ type: t.test_type, value: v, date: t.date, before: b });
    if (b == null || (hi ? v > b : v < b)) best.set(t.test_type, v);
  }
  const newTests = ((tests ?? []) as { test_type: string; date: string }[]).filter((t) => inW(t.date)).length;

  const W = (well ?? []) as Wellness[];
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const wScore = avg(W.filter((w) => inW(w.date)).map((w) => wellnessScore(w)).filter((x): x is number => x != null));
  const wPrev = avg(W.filter((w) => inP(w.date)).map((w) => wellnessScore(w)).filter((x): x is number => x != null));
  const SL = (sleep ?? []) as { date: string; duration_min: number | null; quality: number | null }[];
  const sleepAvg = avg(SL.filter((s) => inW(s.date) && s.duration_min).map((s) => s.duration_min!));
  const sleepPrev = avg(SL.filter((s) => inP(s.date) && s.duration_min).map((s) => s.duration_min!));
  const FD = (food ?? []) as { date: string; kcal: number; protein: number }[];
  const days = new Set(FD.filter((f) => inW(f.date)).map((f) => f.date));
  const kcalAvg = days.size ? FD.filter((f) => inW(f.date)).reduce((a, f) => a + Number(f.kcal), 0) / days.size : null;
  const protAvg = days.size ? FD.filter((f) => inW(f.date)).reduce((a, f) => a + Number(f.protein), 0) / days.size : null;
  const B = (body ?? []) as { date: string; weight_kg: number }[];
  const wNow = B.find((b) => b.date <= end)?.weight_kg;
  const wBefore = B.find((b) => b.date < start)?.weight_kg;

  // Résumé en une phrase
  const tips: string[] = [];
  if (!done.length) tips.push("Aucune séance faite cette semaine : on repart dès lundi !");
  else if (done.length > prevDone.length) tips.push(`Plus de séances que la semaine d'avant (${done.length} contre ${prevDone.length}) 👏`);
  if (prs.length) tips.push(`${prs.length} record${prs.length > 1 ? "s" : ""} battu${prs.length > 1 ? "s" : ""} 🚀`);
  if (sleepAvg != null && sleepAvg < 420) tips.push("Moins de 7 h de sommeil en moyenne : priorité à la récupération.");
  if (wScore != null && wScore < 50) tips.push("Forme basse cette semaine : allège si ça continue.");
  if (load(done) > 0 && load(prevDone) > 0 && load(done) > load(prevDone) * 1.5) tips.push("Charge en forte hausse (+50 %) : attention à la fatigue.");

  const card = "card";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">Rapport hebdo{searchParams.u && prof?.full_name ? ` — ${prof.full_name}` : ""}</h1>
          <p className="text-sm text-zinc-400">Semaine du {formatDate(start, { day: "numeric", month: "long" })} au {formatDate(end, { day: "numeric", month: "long" })}</p>
        </div>
        <div className="flex gap-2">
          <PrintButton />
          <Link href={link(addDays(start, -7))} className="btn-ghost">← Semaine d&apos;avant</Link>
          {start < mondayOf(today()) && <Link href={link(addDays(start, 7))} className="btn-ghost">Semaine suivante →</Link>}
        </div>
      </div>

      {tips.length > 0 && (
        <div className="card space-y-1">
          {tips.map((t) => <p key={t} className="text-sm text-zinc-200">• {t}</p>)}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className={card}>
          <p className="text-sm text-zinc-400">💪 Séances faites</p>
          <p className="font-display text-4xl font-bold text-white">{done.length}<span className="text-xl text-zinc-500"> / {week.filter((s) => s.status !== "annulee").length}</span></p>
          <Delta cur={done.length} prev={prevDone.length} />
        </div>
        <div className={card}>
          <p className="text-sm text-zinc-400">⏱️ Temps d&apos;entraînement</p>
          <p className="font-display text-4xl font-bold text-white">{formatMinutes(minutes(done)) ?? "0 min"}</p>
          <Delta cur={minutes(done)} prev={minutes(prevDone)} unit=" min" />
        </div>
        <div className={card}>
          <p className="text-sm text-zinc-400">📊 Charge (durée × RPE)</p>
          <p className="font-display text-4xl font-bold text-white">{load(done)}<span className="text-xl text-zinc-500"> UA</span></p>
          <Delta cur={load(done)} prev={load(prevDone)} />
        </div>
        <div className={card}>
          <p className="text-sm text-zinc-400">🏋️ Tonnage soulevé</p>
          <p className="font-display text-4xl font-bold text-white">{ton >= 1000 ? `${(ton / 1000).toFixed(1).replace(".", ",")} t` : `${ton} kg`}</p>
          <Delta cur={ton} prev={prevTon} unit=" kg" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className={card}>
          <h2 className="card-title">Séances de la semaine</h2>
          {week.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-400">Aucune séance.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {week.map((s) => (
                <li key={s.id}>
                  <Link href={`/seances/${s.id}`} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm hover:border-arrow-500">
                    <span>
                      <span className="block font-semibold text-white">{s.title}</span>
                      <span className="text-xs text-zinc-400">{formatDate(s.date, { weekday: "short", day: "numeric" })} · {sportLabel(s.sport)}{s.duration_min ? ` · ${formatMinutes(s.duration_min)}` : ""}{s.rpe ? ` · RPE ${s.rpe}` : ""}</span>
                    </span>
                    <span className={`text-xs font-semibold ${s.status === "faite" ? "text-emerald-400" : s.status === "annulee" ? "text-zinc-500" : "text-amber-400"}`}>
                      {s.status === "faite" ? "Faite" : s.status === "annulee" ? "Annulée" : "Non faite"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-6">
          <div className={card}>
            <h2 className="card-title">🚀 Records & tests</h2>
            {prs.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-400">{newTests ? `${newTests} test(s) enregistré(s), pas de record battu.` : "Pas de test cette semaine."}</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {prs.map((p, i) => {
                  const tt = testType(p.type);
                  return <li key={i} className="text-zinc-200">🏆 {tt.label} : <span className="font-semibold text-white">{formatTestValue(tt, p.value)}</span> <span className="text-zinc-500">(avant : {formatTestValue(tt, p.before)})</span></li>;
                })}
              </ul>
            )}
          </div>
          <div className={card}>
            <h2 className="card-title">💚 Récupération</h2>
            <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-zinc-400">Forme moyenne</dt>
                <dd className="font-display text-2xl font-bold" style={{ color: wellnessColor(wScore != null ? Math.round(wScore) : null).color }}>{wScore != null ? `${Math.round(wScore)} %` : "—"}</dd>
                {wScore != null && wPrev != null && <Delta cur={Math.round(wScore)} prev={Math.round(wPrev)} unit=" pts" />}
              </div>
              <div>
                <dt className="text-zinc-400">Sommeil moyen</dt>
                <dd className="font-display text-2xl font-bold text-white">{sleepAvg != null ? formatMinutes(Math.round(sleepAvg)) : "—"}</dd>
                {sleepAvg != null && sleepPrev != null && <Delta cur={Math.round(sleepAvg)} prev={Math.round(sleepPrev)} unit=" min" />}
              </div>
              <div>
                <dt className="text-zinc-400">Calories / jour</dt>
                <dd className="font-display text-2xl font-bold text-white">{kcalAvg != null ? Math.round(kcalAvg) : "—"}</dd>
                {protAvg != null && <span className="text-xs text-zinc-500">{Math.round(protAvg)} g de protéines · {days.size} jour(s) notés</span>}
              </div>
              <div>
                <dt className="text-zinc-400">Poids</dt>
                <dd className="font-display text-2xl font-bold text-white">{wNow ? `${Number(wNow).toFixed(1)} kg` : "—"}</dd>
                {wNow && wBefore ? <span className="text-xs text-zinc-500">{Number(wNow) - Number(wBefore) >= 0 ? "+" : ""}{(Number(wNow) - Number(wBefore)).toFixed(1)} kg vs semaine d&apos;avant</span> : null}
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

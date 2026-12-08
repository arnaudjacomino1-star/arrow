import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { SESSION_STATUS, SPORTS, sportLabel, statusInfo } from "@/lib/constants";
import type { WorkoutSession } from "@/lib/types";
import { addDays, formatDate, formatMinutes, isValidISODate, today } from "@/lib/utils";
import { createSession } from "./actions";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default async function SeancesPage({ searchParams }: { searchParams: { m?: string; d?: string } }) {
  const { supabase, user } = await requireUser();
  const todayISO = today();
  const selected = isValidISODate(searchParams.d) ? searchParams.d : todayISO;
  const month = searchParams.m && /^\d{4}-\d{2}$/.test(searchParams.m) ? searchParams.m : selected.slice(0, 7);

  const [y, m] = month.split("-").map(Number);
  const firstOfMonth = `${month}-01`;
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // lundi = 0
  const gridStart = addDays(firstOfMonth, -firstWeekday);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const weeks = Math.ceil((firstWeekday + daysInMonth) / 7);
  const gridEnd = addDays(gridStart, weeks * 7 - 1);
  const prevMonth = addDays(firstOfMonth, -1).slice(0, 7);
  const nextMonth = addDays(firstOfMonth, 32).slice(0, 7);

  const { data } = await supabase
    .from("workout_sessions")
    .select("*")
    .eq("user_id", user.id)
    .gte("date", gridStart)
    .lte("date", gridEnd)
    .order("date");
  const sessions = (data ?? []) as WorkoutSession[];
  const byDay = new Map<string, WorkoutSession[]>();
  sessions.forEach((s) => byDay.set(s.date, [...(byDay.get(s.date) ?? []), s]));
  const daySessions = byDay.get(selected) ?? [];

  const { data: hist } = await supabase
    .from("workout_sessions")
    .select("*")
    .eq("user_id", user.id)
    .eq("status", "faite")
    .order("date", { ascending: false })
    .limit(8);
  const history = (hist ?? []) as WorkoutSession[];

  const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <section className="card">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="h1 capitalize">{monthLabel}</h1>
          <div className="flex gap-2">
            <Link href={`/seances?m=${prevMonth}`} className="btn-ghost px-3">←</Link>
            <Link href={`/seances?d=${todayISO}`} className="btn-ghost">Aujourd&apos;hui</Link>
            <Link href={`/seances?m=${nextMonth}`} className="btn-ghost px-3">→</Link>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold uppercase tracking-wider text-zinc-500">
          {WEEKDAYS.map((d) => <div key={d} className="py-2">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: weeks * 7 }, (_, i) => {
            const date = addDays(gridStart, i);
            const inMonth = date.slice(0, 7) === month;
            const list = byDay.get(date) ?? [];
            const isSel = date === selected;
            const isToday = date === todayISO;
            return (
              <Link
                key={date}
                href={`/seances?m=${month}&d=${date}`}
                className={`min-h-[76px] rounded-lg border p-1.5 text-left transition sm:min-h-[96px] ${
                  isSel ? "border-arrow-500 bg-arrow-600/10" : "border-night-700 hover:border-violet-500/60"
                } ${inMonth ? "bg-night-950/40" : "opacity-40"}`}
              >
                <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${isToday ? "bg-arrow-600 text-white" : "text-zinc-300"}`}>
                  {Number(date.slice(8))}
                </span>
                <div className="mt-1 space-y-1">
                  {list.slice(0, 3).map((s) => (
                    <div
                      key={s.id}
                      className="truncate rounded px-1 py-0.5 text-[10px] font-medium leading-tight sm:text-[11px]"
                      style={{ background: `${statusInfo(s.status).color}33`, color: statusInfo(s.status).color }}
                    >
                      {s.title}
                    </div>
                  ))}
                  {list.length > 3 && <div className="text-[10px] text-zinc-500">+{list.length - 3}</div>}
                </div>
              </Link>
            );
          })}
        </div>
        <div className="mt-4 flex gap-4 text-xs text-zinc-400">
          {SESSION_STATUS.map((s) => (
            <span key={s.slug} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} /> {s.label}
            </span>
          ))}
        </div>
      </section>

      <aside className="space-y-6">
        <div className="card">
          <h2 className="card-title capitalize">{formatDate(selected, { weekday: "long", day: "numeric", month: "long" })}</h2>
          {daySessions.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">Aucune séance ce jour-là.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {daySessions.map((s) => (
                <li key={s.id}>
                  <Link href={`/seances/${s.id}`} className="flex items-center justify-between rounded-lg border border-night-600 bg-night-950/50 px-3 py-2 hover:border-arrow-500">
                    <span>
                      <span className="block font-semibold">{s.title}</span>
                      <span className="text-xs text-zinc-400">{[sportLabel(s.sport), s.duration_min ? formatMinutes(s.duration_min) : null, s.created_by && s.created_by !== s.user_id ? "Programmée par ton coach" : null].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="text-xs font-semibold" style={{ color: statusInfo(s.status).color }}>{statusInfo(s.status).label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Link href={`/seances/generer?date=${selected}`} className="mt-5 flex items-center justify-between rounded-xl border border-arrow-500/40 bg-arrow-600/10 px-4 py-3 text-sm font-semibold text-white hover:bg-arrow-600/20">
            <span>⚡ Générer une séance automatiquement</span>
            <span className="text-arrow-400">→</span>
          </Link>

          <form action={createSession} className="mt-5 space-y-3 border-t border-night-700 pt-5">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-zinc-300">Nouvelle séance</h3>
            <input className="input" name="title" placeholder="Ex : Force bas du corps" required />
            <div className="grid grid-cols-2 gap-2">
              <input className="input" name="date" type="date" defaultValue={selected} required />
              <input className="input" name="duration_min" inputMode="numeric" placeholder="Durée (min)" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select className="input" name="sport" defaultValue="">
                <option value="">Sport…</option>
                {SPORTS.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
              </select>
              <select className="input" name="status" defaultValue={selected < todayISO ? "faite" : "prevue"}>
                {SESSION_STATUS.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
              </select>
            </div>
            <button className="btn-primary w-full">Créer et ajouter les exercices</button>
          </form>
        </div>

        <div className="card">
          <h2 className="card-title">Dernières séances faites</h2>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">Ton historique apparaîtra ici.</p>
          ) : (
            <ul className="mt-3 divide-y divide-night-700">
              {history.map((s) => (
                <li key={s.id}>
                  <Link href={`/seances/${s.id}`} className="flex justify-between py-2 text-sm hover:text-arrow-400">
                    <span>{s.title}</span>
                    <span className="text-zinc-500">{formatDate(s.date)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

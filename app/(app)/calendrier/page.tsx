import Link from "next/link";
import { GroupCalendar, type CalSession } from "@/components/GroupCalendar";
import { requireStaff } from "@/lib/auth";
import { myPeople } from "@/lib/people";
import { addDays, formatDate, isValidISODate, today } from "@/lib/utils";

const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

export default async function CalendrierPage({ searchParams }: { searchParams: { w?: string; g?: string } }) {
  const { supabase, user } = await requireStaff();
  const start = mondayOf(isValidISODate(searchParams.w) ? searchParams.w : today());
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const { athletes: all, groups } = await myPeople(supabase, user.id, true);

  let athletes = all;
  if (searchParams.g) {
    const { data: gm } = await supabase.from("group_members").select("athlete_id").eq("group_id", searchParams.g);
    const ids = new Set(((gm ?? []) as { athlete_id: string }[]).map((m) => m.athlete_id));
    athletes = all.filter((a) => ids.has(a.id));
  }
  const ids = athletes.map((a) => a.id);
  const { data } = ids.length
    ? await supabase.from("workout_sessions").select("id, user_id, title, date, status, duration_min").in("user_id", ids).gte("date", days[0]).lte("date", days[6]).order("date")
    : { data: [] };
  const sessions = (data ?? []) as CalSession[];
  const link = (over: { w?: string; g?: string }) => {
    const p = new URLSearchParams();
    const w = over.w ?? start;
    const g = over.g ?? searchParams.g;
    p.set("w", w);
    if (g) p.set("g", g);
    return `/calendrier?${p.toString()}`;
  };
  const done = sessions.filter((s) => s.status === "faite").length;
  const planned = sessions.filter((s) => s.status !== "annulee").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">Planning du groupe</h1>
          <p className="text-sm text-zinc-400">
            Semaine du {formatDate(days[0], { day: "numeric", month: "long" })} au {formatDate(days[6], { day: "numeric", month: "long" })} · {done} / {planned} séances faites
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={link({ w: addDays(start, -7) })} className="btn-ghost">←</Link>
          <Link href={link({ w: mondayOf(today()) })} className="btn-ghost">Cette semaine</Link>
          <Link href={link({ w: addDays(start, 7) })} className="btn-ghost">→</Link>
        </div>
      </div>

      {groups.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={`/calendrier?w=${start}`} className={`rounded-full px-3 py-1 ${!searchParams.g ? "bg-arrow-600 text-white" : "bg-white/5 text-zinc-300 hover:bg-white/10"}`}>Tous</Link>
          {groups.map((g) => (
            <Link key={g.id} href={`/calendrier?w=${start}&g=${g.id}`} className={`rounded-full px-3 py-1 ${searchParams.g === g.id ? "bg-arrow-600 text-white" : "bg-white/5 text-zinc-300 hover:bg-white/10"}`}>{g.name}</Link>
          ))}
        </div>
      )}

      {athletes.length === 0 ? (
        <div className="card text-sm text-zinc-400">Aucun athlète suivi pour l&apos;instant.</div>
      ) : (
        <GroupCalendar key={`${start}-${searchParams.g ?? ""}`} days={days} athletes={athletes} sessions={sessions} todayISO={today()} />
      )}

      <div className="flex flex-wrap gap-4 text-xs text-zinc-400">
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-sky-500/50 bg-sky-500/10" />Prévue</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-emerald-500/60 bg-emerald-500/15" />Faite</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-zinc-600 bg-zinc-800/50" />Annulée</span>
      </div>
    </div>
  );
}

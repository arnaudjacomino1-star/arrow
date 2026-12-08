import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { requireStaff } from "@/lib/auth";
import { acwr, sessionLoad, weeklyLoads, wellnessColor, wellnessScore, type Wellness } from "@/lib/load";
import { addDays, formatDate, today } from "@/lib/utils";

type S = { user_id: string; date: string; status: string; rpe: number | null; duration_min: number | null };
type P = { id: string; full_name: string | null; avatar_url: string | null; main_sport: string | null };

function Kpi({ label, value, sub, color, icon }: { label: string; value: React.ReactNode; sub?: string; color: string; icon: Parameters<typeof Icon>[0]["name"] }) {
  return (
    <div className="card overflow-hidden" style={{ borderColor: `${color}40` }}>
      <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-25 blur-2xl" style={{ background: color }} />
      <div className="relative flex items-start justify-between">
        <p className="label">{label}</p>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg text-white" style={{ background: color }}>
          <Icon name={icon} size={16} />
        </span>
      </div>
      <p className="relative font-display text-4xl font-bold">{value}</p>
      {sub && <p className="relative text-xs text-zinc-400">{sub}</p>}
    </div>
  );
}

export default async function TeamStatsPage() {
  const { supabase, user } = await requireStaff();
  const t = today();
  const { data: links } = await supabase.from("coach_athletes").select("athlete_id").eq("coach_id", user.id);
  const ids = ((links ?? []) as { athlete_id: string }[]).map((l) => l.athlete_id);

  const empty = { data: [] as unknown[] };
  const [{ data: pr }, { data: ss }, { data: wl }, { data: inj }, { data: gr }] = await Promise.all([
    ids.length ? supabase.from("profiles").select("id, full_name, avatar_url, main_sport").in("id", ids).order("full_name") : empty,
    ids.length ? supabase.from("workout_sessions").select("user_id, date, status, rpe, duration_min").in("user_id", ids).gte("date", addDays(t, -56)).lte("date", addDays(t, 7)) : empty,
    ids.length ? supabase.from("wellness_logs").select("*").in("user_id", ids).gte("date", addDays(t, -6)) : empty,
    ids.length ? supabase.from("injuries").select("user_id, zone, status").in("user_id", ids).neq("status", "guerie") : empty,
    supabase.from("training_groups").select("id, name").eq("coach_id", user.id).order("name"),
  ]);
  const people = (pr ?? []) as P[];
  const sessions = (ss ?? []) as S[];
  const wellness = (wl ?? []) as (Wellness & { user_id: string })[];
  const injuries = (inj ?? []) as { user_id: string; zone: string; status: string }[];
  const groups = (gr ?? []) as { id: string; name: string }[];

  // Présences des 4 dernières semaines, par groupe
  const gIds = groups.map((g) => g.id);
  const { data: gs } = gIds.length ? await supabase.from("group_sessions").select("id, group_id, date").in("group_id", gIds).gte("date", addDays(t, -28)).lte("date", t) : empty;
  const gSessions = (gs ?? []) as { id: string; group_id: string; date: string }[];
  const gsIds = gSessions.map((g) => g.id);
  const [{ data: att }, { data: ratt }] = gsIds.length
    ? await Promise.all([
        supabase.from("attendance").select("group_session_id, status").in("group_session_id", gsIds),
        supabase.from("roster_attendance").select("group_session_id, status").in("group_session_id", gsIds),
      ])
    : [empty, empty];
  const marks = [...((att ?? []) as { group_session_id: string; status: string }[]), ...((ratt ?? []) as { group_session_id: string; status: string }[])];

  // Par athlète
  const week0 = addDays(t, -6);
  const rows = people.map((p) => {
    const mine = sessions.filter((s) => s.user_id === p.id);
    const past7 = mine.filter((s) => s.date >= week0 && s.date <= t);
    const done7 = past7.filter((s) => s.status === "faite").length;
    const planned7 = past7.filter((s) => s.status !== "annulee").length;
    const ch = acwr(mine, t);
    const w = wellness.filter((x) => x.user_id === p.id);
    const wToday = w.find((x) => x.date === t);
    const scores = w.map((x) => wellnessScore(x)).filter((v): v is number => v != null);
    const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    const last = mine.filter((s) => s.status === "faite" && s.date <= t).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    const hurt = injuries.filter((i) => i.user_id === p.id);
    const risk = (ch.ratio && ch.ratio > 1.5 ? 3 : ch.ratio && ch.ratio > 1.3 ? 2 : 0) + (wellnessScore(wToday) != null && wellnessScore(wToday)! < 45 ? 2 : 0) + (hurt.length ? 2 : 0) + (wToday?.pain ? 1 : 0);
    return { p, done7, planned7, load7: past7.reduce((a, s) => a + sessionLoad(s), 0), ch, today: wellnessScore(wToday), pain: wToday?.pain ?? null, avg, last, hurt, risk };
  });
  rows.sort((a, b) => b.risk - a.risk || (a.p.full_name ?? "").localeCompare(b.p.full_name ?? ""));

  const done7 = rows.reduce((a, r) => a + r.done7, 0);
  const planned7 = rows.reduce((a, r) => a + r.planned7, 0);
  const todays = rows.map((r) => r.today).filter((v): v is number => v != null);
  const teamWell = todays.length ? Math.round(todays.reduce((a, b) => a + b, 0) / todays.length) : null;
  const danger = rows.filter((r) => r.ch.ratio != null && r.ch.ratio > 1.3).length;
  const teamWeeks = weeklyLoads(sessions, t);
  const maxW = Math.max(1, ...teamWeeks.map((w) => w.load));

  return (
    <div className="space-y-6">
      <Link href="/athletes" className="text-sm text-zinc-400 hover:text-white">← Athlètes</Link>
      <div>
        <h1 className="h1">Stats de l&apos;équipe</h1>
        <p className="text-sm text-zinc-400">{people.length} athlète{people.length > 1 ? "s" : ""} suivi{people.length > 1 ? "s" : ""} · les plus à surveiller en premier</p>
      </div>

      {people.length === 0 ? (
        <p className="card text-sm text-zinc-400">Ajoute des athlètes dans l&apos;onglet Athlètes pour voir les stats de ton équipe.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Séances faites (7 j)" value={<>{done7}<span className="text-xl text-zinc-500"> / {planned7}</span></>} sub={planned7 ? `${Math.round((done7 / planned7) * 100)} % de réalisation` : "Aucune séance prévue"} color="#ef4444" icon="calendar" />
            <Kpi label="Forme moyenne du jour" value={teamWell != null ? `${teamWell} %` : "—"} sub={`${todays.length} / ${people.length} ont rempli le questionnaire`} color={wellnessColor(teamWell).color} icon="heart" />
            <Kpi label="Charge à surveiller" value={danger} sub="athlète(s) avec ACWR > 1,3" color={danger ? "#f59e0b" : "#22c55e"} icon="activity" />
            <Kpi label="Blessures en cours" value={new Set(injuries.map((i) => i.user_id)).size} sub={`${injuries.length} blessure(s) active(s)`} color={injuries.length ? "#ef4444" : "#22c55e"} icon="shield" />
          </div>

          <div className="card overflow-x-auto">
            <h2 className="card-title mb-3">Athlète par athlète</h2>
            <table className="table min-w-[760px]">
              <thead>
                <tr>
                  <th>Athlète</th>
                  <th className="text-center">Séances 7 j</th>
                  <th className="text-center">Charge 7 j</th>
                  <th className="text-center">ACWR</th>
                  <th className="text-center">Forme du jour</th>
                  <th className="text-center">Forme 7 j</th>
                  <th>Dernière séance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.p.id} className={r.risk >= 3 ? "bg-arrow-600/10" : r.risk >= 2 ? "bg-amber-500/5" : ""}>
                    <td>
                      <Link href={`/athletes/${r.p.id}`} className="flex items-center gap-2 font-semibold hover:text-white">
                        <Avatar url={r.p.avatar_url} name={r.p.full_name} size={30} />
                        <span>
                          {r.p.full_name}
                          {r.hurt.length > 0 && <span className="ml-1.5 text-xs text-arrow-400">🩹 {r.hurt.map((h) => h.zone).join(", ")}</span>}
                          {r.pain && <span className="block text-xs font-normal text-amber-300">Douleur : {r.pain}</span>}
                        </span>
                      </Link>
                    </td>
                    <td className="text-center">{r.done7} / {r.planned7}</td>
                    <td className="text-center">{r.load7 || "—"}</td>
                    <td className="text-center font-semibold" style={{ color: r.ch.zone.color }}>{r.ch.ratio ?? "—"}</td>
                    <td className="text-center font-semibold" style={{ color: wellnessColor(r.today).color }}>{r.today != null ? `${r.today} %` : "—"}</td>
                    <td className="text-center text-zinc-300">{r.avg != null ? `${r.avg} %` : "—"}</td>
                    <td className="text-zinc-400">{r.last ? formatDate(r.last.date, { day: "numeric", month: "short" }) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-zinc-500">En rouge / orange : charge qui monte trop vite, forme basse, douleur ou blessure. Clique sur un athlète pour voir sa fiche.</p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card">
              <h2 className="card-title">Charge de l&apos;équipe (8 semaines)</h2>
              <div className="mt-4 flex h-40 items-end gap-2">
                {teamWeeks.map((w) => (
                  <div key={w.start} className="flex flex-1 flex-col items-center gap-1" title={`${w.load} UA · ${w.count} séances`}>
                    <span className="text-[10px] text-zinc-400">{w.count || ""}</span>
                    <div className="w-full rounded-t-md" style={{ height: `${Math.max(2, (w.load / maxW) * 120)}px`, background: "linear-gradient(to top, rgb(var(--a)), rgb(var(--b)))" }} />
                    <span className="text-[10px] text-zinc-500">{formatDate(w.start)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-zinc-500">Barres = charge totale (RPE × durée) · chiffre = nombre de séances faites.</p>
            </div>

            <div className="card">
              <h2 className="card-title">Présences par groupe (4 semaines)</h2>
              {groups.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-500">Aucun groupe. Crée-en dans l&apos;onglet Athlètes pour suivre les présences.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {groups.map((g) => {
                    const sIds = new Set(gSessions.filter((s) => s.group_id === g.id).map((s) => s.id));
                    const m = marks.filter((x) => sIds.has(x.group_session_id));
                    const present = m.filter((x) => x.status === "present" || x.status === "retard").length;
                    const rate = m.length ? Math.round((present / m.length) * 100) : null;
                    return (
                      <li key={g.id}>
                        <div className="mb-1 flex justify-between text-sm">
                          <Link href={`/athletes/groupes/${g.id}`} className="font-semibold hover:text-white">{g.name}</Link>
                          <span className="text-zinc-400">{rate != null ? `${rate} %` : "—"} · {sIds.size} séance{sIds.size > 1 ? "s" : ""}</span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-night-700">
                          <div className="h-full rounded-full" style={{ width: `${rate ?? 0}%`, background: rate == null ? "transparent" : rate >= 80 ? "#22c55e" : rate >= 60 ? "#eab308" : "#ef4444" }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireUser } from "@/lib/auth";
import { fmtNum, metricInfo, unitOf, type Challenge } from "@/lib/challenges";
import { myFriends } from "@/lib/friends";
import { formatDate, today } from "@/lib/utils";
import { addLog, deleteLog, inviteFriend, leaveChallenge } from "../actions";

export default async function DefiPage({ params, searchParams }: { params: { id: string }; searchParams: { erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("challenges").select("*").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  const c = data as Challenge;
  const [{ data: sc }, { data: logs }, friends] = await Promise.all([
    supabase.rpc("challenge_scores", { p_challenge: c.id }),
    supabase.from("challenge_logs").select("id, user_id, date, amount, note").eq("challenge_id", c.id).order("date", { ascending: false }).limit(50),
    myFriends(supabase, user.id),
  ]);
  const scores = ((sc ?? []) as { user_id: string; full_name: string | null; avatar_url: string | null; score: number }[]).map((x) => ({ ...x, score: Number(x.score) }));
  const total = scores.reduce((a, x) => a + x.score, 0);
  const max = Math.max(1, ...scores.map((x) => x.score));
  const u = unitOf(c);
  const t = today();
  const over = c.end_date < t;
  const daysLeft = Math.round((Date.parse(c.end_date) - Date.parse(t)) / 86400000);
  const inChallenge = new Set(scores.map((s) => s.user_id));
  const toInvite = friends.filter((f) => !inChallenge.has(f.id));
  const name = (id: string) => (id === user.id ? "Toi" : scores.find((s) => s.user_id === id)?.full_name ?? "Ami");

  return (
    <div className="space-y-6">
      <Link href="/defis" className="text-sm text-zinc-400 hover:text-white">← Défis</Link>
      <div className="relative overflow-hidden rounded-3xl p-6 shadow-2xl" style={{ background: "linear-gradient(120deg, rgb(var(--a)), rgb(var(--b)))" }}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/80">{metricInfo(c.metric).label}</p>
        <h1 className="font-display text-4xl font-bold uppercase text-white drop-shadow">🏁 {c.title}</h1>
        <p className="mt-1 text-sm text-white/85">
          Du {formatDate(c.start_date, { day: "numeric", month: "long" })} au {formatDate(c.end_date, { day: "numeric", month: "long" })} ·{" "}
          {over ? "terminé" : daysLeft === 0 ? "dernier jour !" : `encore ${daysLeft} jour${daysLeft > 1 ? "s" : ""}`}
        </p>
        {c.target ? (
          <div className="mt-4 max-w-xl">
            <div className="h-3 overflow-hidden rounded-full bg-black/25">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, (total / Number(c.target)) * 100)}%` }} />
            </div>
            <p className="mt-1 text-sm font-semibold text-white">Ensemble : {fmtNum(total)} / {fmtNum(Number(c.target))} {u}{total >= Number(c.target) ? " 🎉 objectif atteint !" : ""}</p>
          </div>
        ) : null}
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="card">
          <h2 className="card-title">{over ? "🏆 Classement final" : "Classement en direct"}</h2>
          <ol className="mt-4 space-y-3">
            {scores.map((s, i) => (
              <li key={s.user_id} className={`rounded-xl p-2 ${s.user_id === user.id ? "bg-arrow-600/15" : ""}`}>
                <div className="flex items-center gap-3">
                  <span className="w-7 text-center font-display text-xl font-bold text-zinc-300">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
                  <Avatar url={s.avatar_url} name={s.full_name} size={34} />
                  {s.user_id === user.id ? (
                    <span className="flex-1 font-semibold text-white">Toi</span>
                  ) : (
                    <Link href={`/amis/${s.user_id}`} className="flex-1 font-semibold text-white hover:underline">{s.full_name}</Link>
                  )}
                  <span className="font-display text-xl font-bold text-white">{fmtNum(s.score)} <span className="text-xs font-normal text-zinc-400">{u}</span></span>
                </div>
                <div className="ml-10 mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full" style={{ width: `${(s.score / max) * 100}%`, background: "linear-gradient(90deg, rgb(var(--a)), rgb(var(--b)))" }} />
                </div>
              </li>
            ))}
          </ol>
          {metricInfo(c.metric).auto && <p className="mt-4 text-xs text-zinc-500">Calculé automatiquement à partir des séances passées en « faite » entre les deux dates.</p>}
        </div>

        <div className="space-y-4">
          {c.metric === "manuel" && !over && (
            <form action={addLog} className="card space-y-2">
              <h2 className="card-title">➕ Ajouter mes {u || "points"}</h2>
              <input type="hidden" name="id" value={c.id} />
              <div className="grid grid-cols-2 gap-2">
                <input name="amount" className="input" inputMode="decimal" placeholder={`Combien (${u})`} required />
                <input name="date" type="date" className="input" defaultValue={t} />
              </div>
              <input name="note" className="input" placeholder="Note (facultatif)" />
              <button className="btn-primary w-full">Ajouter</button>
            </form>
          )}

          {c.metric === "manuel" && (logs ?? []).length > 0 && (
            <div className="card">
              <h2 className="card-title">Dernières saisies</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {((logs ?? []) as { id: string; user_id: string; date: string; amount: number; note: string | null }[]).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2">
                    <span className="text-zinc-300">
                      <span className="font-semibold text-white">{name(l.user_id)}</span> +{fmtNum(Number(l.amount))} {u}
                      <span className="text-xs text-zinc-500"> · {formatDate(l.date)}{l.note ? ` · ${l.note}` : ""}</span>
                    </span>
                    {l.user_id === user.id && (
                      <form action={deleteLog}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="log" value={l.id} />
                        <button className="text-xs text-zinc-500 hover:text-arrow-400">✕</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!over && (
            <div className="card space-y-3">
              <h2 className="card-title">Inviter</h2>
              <p className="text-sm text-zinc-300">Code du défi : <span className="font-display text-2xl font-bold tracking-[0.25em] text-white">{c.invite_code}</span></p>
              {toInvite.length > 0 && (
                <ul className="space-y-1.5">
                  {toInvite.map((f) => (
                    <li key={f.id} className="flex items-center gap-2">
                      <Avatar url={f.avatar_url} name={f.full_name} size={28} />
                      <span className="flex-1 text-sm text-white">{f.full_name}</span>
                      <form action={inviteFriend}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="user" value={f.id} />
                        <button className="btn-ghost px-2.5 py-1 text-xs">+ Inviter</button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form action={leaveChallenge}>
            <input type="hidden" name="id" value={c.id} />
            <ConfirmButton message={c.owner_id === user.id ? "Supprimer ce défi pour tout le monde ?" : "Quitter ce défi ?"}>
              {c.owner_id === user.id ? "Supprimer le défi" : "Quitter le défi"}
            </ConfirmButton>
          </form>
        </div>
      </div>
    </div>
  );
}

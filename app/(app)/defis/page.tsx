import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { METRICS, fmtNum, metricInfo, unitOf, type Challenge } from "@/lib/challenges";
import { myFriends } from "@/lib/friends";
import { addDays, formatDate, today } from "@/lib/utils";
import { createChallenge, joinChallenge } from "./actions";

const IDEAS = [
  { title: "Le plus de séances en décembre", metric: "seances", days: 30 },
  { title: "100 km de course ce mois-ci", metric: "manuel", unit: "km", target: 100, days: 30 },
  { title: "1000 burpees à plusieurs", metric: "manuel", unit: "burpees", target: 1000, days: 14 },
  { title: "Le plus de minutes d'entraînement", metric: "minutes", days: 7 },
];

export default async function DefisPage({ searchParams }: { searchParams: { erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("challenges").select("*").order("end_date", { ascending: false });
  if (error) {
    return <div className="card text-sm text-zinc-300">Les défis ne sont pas encore activés : il faut lancer le fichier <code>0024_defis_profils.sql</code> dans Supabase.</div>;
  }
  const list = (data ?? []) as Challenge[];
  const t = today();
  const live = list.filter((c) => c.end_date >= t);
  const past = list.filter((c) => c.end_date < t);
  const scores = await Promise.all(live.map((c) => supabase.rpc("challenge_scores", { p_challenge: c.id })));
  const friends = await myFriends(supabase, user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Défis</h1>
        <p className="text-sm text-zinc-400">Lance un défi à tes potes : séances, minutes, km, burpees… Le classement se met à jour tout seul.</p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-zinc-400">En cours ({live.length})</h2>
          {live.length === 0 && <div className="card text-sm text-zinc-400">Aucun défi en cours. Crée le premier 👉</div>}
          {live.map((c, i) => {
            const sc = ((scores[i].data ?? []) as { user_id: string; full_name: string | null; score: number }[]).map((x) => ({ ...x, score: Number(x.score) }));
            const total = sc.reduce((a, x) => a + x.score, 0);
            const myRank = sc.findIndex((x) => x.user_id === user.id) + 1;
            const daysLeft = Math.round((Date.parse(c.end_date) - Date.parse(t)) / 86400000);
            const u = unitOf(c);
            return (
              <Link key={c.id} href={`/defis/${c.id}`} className="card block transition hover:border-arrow-500">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-xl font-bold text-white">🏁 {c.title}</p>
                    <p className="text-xs text-zinc-400">{metricInfo(c.metric).label} · {daysLeft === 0 ? "dernier jour !" : `encore ${daysLeft} jour${daysLeft > 1 ? "s" : ""}`} · {sc.length} participant{sc.length > 1 ? "s" : ""}</p>
                  </div>
                  {myRank > 0 && <span className="shrink-0 rounded-full bg-arrow-600/25 px-3 py-1 font-display text-lg font-bold text-white">{["🥇", "🥈", "🥉"][myRank - 1] ?? `${myRank}e`}</span>}
                </div>
                {c.target ? (
                  <div className="mt-3">
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, (total / Number(c.target)) * 100)}%`, background: "linear-gradient(90deg, rgb(var(--a)), rgb(var(--b)))" }} />
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">Ensemble : {fmtNum(total)} / {fmtNum(Number(c.target))} {u}</p>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-zinc-300">En tête : <span className="font-semibold text-white">{sc[0]?.user_id === user.id ? "toi" : sc[0]?.full_name ?? "—"}</span> ({fmtNum(sc[0]?.score ?? 0)} {u})</p>
                )}
              </Link>
            );
          })}
          {past.length > 0 && (
            <div className="card">
              <h2 className="card-title">Terminés</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {past.map((c) => (
                  <li key={c.id}><Link href={`/defis/${c.id}`} className="text-zinc-300 hover:text-white hover:underline">✓ {c.title}</Link> <span className="text-xs text-zinc-500">· fini le {formatDate(c.end_date)}</span></li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <form action={createChallenge} className="card space-y-3">
            <h2 className="card-title">Nouveau défi</h2>
            <div className="flex flex-wrap gap-1.5">
              {IDEAS.map((i) => (
                <span key={i.title} className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-zinc-400">💡 {i.title}</span>
              ))}
            </div>
            <input name="title" className="input" placeholder="Nom du défi" required />
            <select name="metric" className="input" defaultValue="seances">
              {METRICS.map((m) => <option key={m.slug} value={m.slug}>{m.label}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input name="unit" className="input" placeholder="Unité si à saisir (km…)" />
              <input name="target" className="input" inputMode="decimal" placeholder="Objectif commun (facultatif)" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label" htmlFor="start_date">Début</label><input id="start_date" name="start_date" type="date" className="input" defaultValue={t} /></div>
              <div><label className="label" htmlFor="end_date">Fin</label><input id="end_date" name="end_date" type="date" className="input" defaultValue={addDays(t, 30)} required /></div>
            </div>
            {friends.length > 0 && (
              <div>
                <p className="label">Inviter</p>
                <div className="flex flex-wrap gap-2">
                  {friends.map((f) => (
                    <label key={f.id} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm has-[:checked]:border-arrow-500">
                      <input type="checkbox" name="invite" value={f.id} className="accent-arrow-500" /> {f.full_name}
                    </label>
                  ))}
                </div>
              </div>
            )}
            <button className="btn-primary w-full">🏁 Lancer le défi</button>
          </form>
          <form action={joinChallenge} className="card flex gap-2">
            <input name="code" className="input uppercase" placeholder="Code d'un défi" required />
            <button className="btn-ghost shrink-0">Rejoindre</button>
          </form>
        </div>
      </div>
    </div>
  );
}

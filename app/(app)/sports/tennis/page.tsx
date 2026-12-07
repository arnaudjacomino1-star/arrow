import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireUser } from "@/lib/auth";
import { FFT_RANKINGS, MATCH_STATS, rankIndex, ROUNDS, SURFACES, surfaceLabel } from "@/lib/tennis";
import { formatDate, today } from "@/lib/utils";
import { addMatch, deleteMatch, setRanking } from "../actions";

type M = { id: string; date: string; tournament: string | null; round: string | null; match_type: string | null; surface: string | null; opponent: string | null; opponent_ranking: string | null; my_ranking: string | null; won: boolean; score: string | null; duration_min: number | null; stats: Record<string, number>; notes: string | null };

const pct = (w: number, n: number) => (n ? `${Math.round((w / n) * 100)} %` : "—");

export default async function TennisPage({ searchParams }: { searchParams: { u?: string } }) {
  const { supabase, user } = await requireUser();
  const who = searchParams.u ?? user.id;
  const mine = who === user.id;
  const { data: p } = await supabase.from("profiles").select("full_name, tennis_ranking").eq("id", who).maybeSingle();
  const { data } = await supabase.from("tennis_matches").select("*").eq("user_id", who).order("date", { ascending: false });
  const matches = (data ?? []) as M[];
  const year = today().slice(0, 4);
  const season = matches.filter((m) => m.date.startsWith(year));
  const wins = (list: M[]) => list.filter((m) => m.won).length;
  const myRank = rankIndex(p?.tennis_ranking);
  const higher = matches.filter((m) => rankIndex(m.opponent_ranking) > myRank && myRank >= 0);
  const backUrl = mine ? "/sports/tennis" : `/sports/tennis?u=${who}`;
  const avg = (k: string) => {
    const v = matches.map((m) => m.stats?.[k]).filter((x): x is number => typeof x === "number");
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  };

  return (
    <div className="space-y-6">
      <Link href={mine ? "/sports" : `/athletes/${who}`} className="text-sm text-zinc-400 hover:text-white">← {mine ? "Sports" : p?.full_name}</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">🎾 Tennis{!mine && ` — ${p?.full_name}`}</h1>
          <p className="text-sm text-zinc-400">Classement : <span className="font-semibold text-arrow-400">{p?.tennis_ranking ?? "non renseigné"}</span></p>
        </div>
        {mine && (
          <form action={setRanking} className="flex gap-2">
            <select className="input w-32" name="ranking" defaultValue={p?.tennis_ranking ?? ""}>
              <option value="">Classement…</option>
              {FFT_RANKINGS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <button className="btn-ghost">OK</button>
          </form>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card"><p className="label">Saison {year}</p><p className="font-display text-3xl font-bold">{wins(season)} V · {season.length - wins(season)} D</p><p className="text-xs text-zinc-500">{pct(wins(season), season.length)} de victoires</p></div>
        <div className="card"><p className="label">Contre mieux classés</p><p className="font-display text-3xl font-bold">{wins(higher)} / {higher.length}</p><p className="text-xs text-zinc-500">« perfs »</p></div>
        <div className="card">
          <p className="label">Par surface</p>
          {SURFACES.map((s) => {
            const l = matches.filter((m) => m.surface === s.slug);
            return l.length ? <p key={s.slug} className="text-sm">{s.label} : <b>{pct(wins(l), l.length)}</b> <span className="text-zinc-500">({l.length})</span></p> : null;
          })}
          {!matches.some((m) => m.surface) && <p className="text-sm text-zinc-500">—</p>}
        </div>
        <div className="card">
          <p className="label">Moyennes</p>
          {MATCH_STATS.map((s) => (avg(s.key) != null ? <p key={s.key} className="text-sm">{s.label} : <b>{avg(s.key)}</b></p> : null))}
          {!MATCH_STATS.some((s) => avg(s.key) != null) && <p className="text-sm text-zinc-500">Ajoute des stats à tes matchs.</p>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="card">
          <h2 className="card-title mb-3">Matchs</h2>
          {matches.length === 0 ? (
            <p className="text-sm text-zinc-500">Aucun match enregistré.</p>
          ) : (
            <ul className="divide-y divide-night-700">
              {matches.map((m) => (
                <li key={m.id} className="flex items-start gap-3 py-2.5 text-sm">
                  <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-bold ${m.won ? "bg-emerald-500 text-night-950" : "bg-arrow-600"}`}>{m.won ? "V" : "D"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {m.opponent ?? "Adversaire"} {m.opponent_ranking && <span className="text-zinc-400">({m.opponent_ranking})</span>} <span className="font-normal text-zinc-300">{m.score}</span>
                    </p>
                    <p className="text-xs text-zinc-500">
                      {[formatDate(m.date, { day: "numeric", month: "short", year: "numeric" }), m.tournament, m.round, m.match_type === "double" ? "Double" : null, m.surface ? surfaceLabel(m.surface) : null, m.duration_min ? `${m.duration_min} min` : null].filter(Boolean).join(" · ")}
                    </p>
                    {Object.keys(m.stats ?? {}).length > 0 && <p className="text-xs text-zinc-400">{MATCH_STATS.filter((s) => m.stats[s.key] != null).map((s) => `${s.label} ${m.stats[s.key]}`).join(" · ")}</p>}
                    {m.notes && <p className="text-xs text-zinc-300">{m.notes}</p>}
                  </div>
                  <form action={deleteMatch}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="back" value={backUrl} />
                    <ConfirmButton message="Supprimer ce match ?" className="text-xs text-zinc-500 hover:text-arrow-400">✕</ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form action={addMatch} className="card space-y-3">
          <input type="hidden" name="user_id" value={who} />
          <input type="hidden" name="back" value={backUrl} />
          <h2 className="card-title">Ajouter un match</h2>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-night-600 py-2 has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-500/15">
              <input type="radio" name="won" value="oui" required className="sr-only" /> Victoire
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-night-600 py-2 has-[:checked]:border-arrow-500 has-[:checked]:bg-arrow-500/15">
              <input type="radio" name="won" value="non" className="sr-only" /> Défaite
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input className="input" type="date" name="date" defaultValue={today()} />
            <input className="input" name="score" placeholder="6/4 3/6 7/5" />
            <input className="input" name="opponent" placeholder="Adversaire" />
            <select className="input" name="opponent_ranking" defaultValue="">
              <option value="">Son classement</option>
              {FFT_RANKINGS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <input className="input" name="tournament" placeholder="Tournoi / équipe" />
            <select className="input" name="round" defaultValue="">
              <option value="">Tour</option>
              {ROUNDS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select className="input" name="surface" defaultValue="">
              <option value="">Surface</option>
              {SURFACES.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
            </select>
            <select className="input" name="match_type" defaultValue="simple">
              <option value="simple">Simple</option>
              <option value="double">Double</option>
            </select>
            <input className="input" name="duration_min" inputMode="numeric" placeholder="Durée (min)" />
            <input type="hidden" name="my_ranking" value={p?.tennis_ranking ?? ""} />
          </div>
          <details>
            <summary className="cursor-pointer text-sm text-zinc-400">Statistiques (facultatif)</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {MATCH_STATS.map((s) => <input key={s.key} className="input" name={`stat_${s.key}`} inputMode="numeric" placeholder={s.label} />)}
            </div>
          </details>
          <textarea className="input min-h-[60px]" name="notes" placeholder="Ce qui a marché / à travailler…" />
          <button className="btn-primary w-full">Enregistrer</button>
        </form>
      </div>
    </div>
  );
}

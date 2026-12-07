import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireUser } from "@/lib/auth";
import { benchmark } from "@/lib/benchmarks";
import { blockSummary } from "@/lib/strength";
import { formatDate, today } from "@/lib/utils";
import { deleteWodScore, logWod, scheduleWod } from "../../actions";

export default async function WodPage({ params, searchParams }: { params: { slug: string }; searchParams: { ok?: string; erreur?: string } }) {
  const b = benchmark(params.slug);
  if (!b) notFound();
  const { supabase, user } = await requireUser();
  const lower = b.type === "time";
  const [{ data: mine }, { data: board }] = await Promise.all([
    supabase.from("wod_scores").select("*").eq("user_id", user.id).eq("wod", b.slug).order("date", { ascending: false }),
    supabase.rpc("wod_leaderboard", { p_wod: b.slug, p_lower_is_better: lower }),
  ]);
  const scores = (mine ?? []) as { id: string; date: string; score_text: string; value: number; rx: boolean; notes: string | null }[];
  const ranking = (board ?? []) as { user_id: string; full_name: string | null; avatar_url: string | null; score_text: string; rx: boolean; date: string }[];
  const pr = [...scores].sort((x, y) => Number(y.rx) - Number(x.rx) || (lower ? x.value - y.value : y.value - x.value))[0];

  return (
    <div className="space-y-6">
      <Link href="/sports/wods" className="text-sm text-zinc-400 hover:text-white">← WODs</Link>
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-arrow-400">{b.family} · {blockSummary({ format: b.format, duration_sec: b.duration_sec, cap_sec: b.cap_sec })}</p>
        <h1 className="h1">{b.name}</h1>
        <p className="mt-1 text-lg">{b.rx}</p>
        {b.scaled && <p className="text-sm text-zinc-400">Scaled : {b.scaled}</p>}
      </div>
      {searchParams.ok && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">✓ Score enregistré 💪</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title mb-3">🏆 Classement</h2>
            {ranking.length === 0 ? (
              <p className="text-sm text-zinc-500">Personne n&apos;a encore de score. Sois le premier !</p>
            ) : (
              <ol className="space-y-1.5">
                {ranking.map((r, i) => (
                  <li key={r.user_id} className={`flex items-center gap-3 rounded-lg px-2.5 py-2 ${r.user_id === user.id ? "bg-arrow-600/15" : "bg-night-950/40"}`}>
                    <span className="w-6 text-center font-display text-lg font-bold text-zinc-400">{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>
                    <Avatar url={r.avatar_url} name={r.full_name} size={30} />
                    <span className="flex-1 font-semibold">{r.full_name}</span>
                    <span className="font-display text-lg font-bold">{r.score_text}</span>
                    {!r.rx && <span className="text-xs text-zinc-500">scaled</span>}
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-2 text-xs text-zinc-500">Ton coach et les athlètes qu&apos;il suit. Rx avant scaled.</p>
          </div>
          <div className="card">
            <h2 className="card-title mb-2">Mes scores</h2>
            {scores.length === 0 ? <p className="text-sm text-zinc-500">—</p> : (
              <ul className="divide-y divide-night-700 text-sm">
                {scores.map((s) => (
                  <li key={s.id} className="flex items-center justify-between py-2">
                    <span>{formatDate(s.date, { day: "numeric", month: "short", year: "numeric" })} {s.notes && <span className="text-zinc-500">· {s.notes}</span>}</span>
                    <span className="flex items-center gap-3">
                      <b className={s.id === pr?.id ? "text-arrow-400" : ""}>{s.id === pr?.id ? "🏆 " : ""}{s.score_text}{s.rx ? "" : " (scaled)"}</b>
                      <form action={deleteWodScore}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="wod" value={b.slug} />
                        <ConfirmButton message="Supprimer ce score ?" className="text-xs text-zinc-500 hover:text-arrow-400">✕</ConfirmButton>
                      </form>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <aside className="space-y-6">
          <form action={logWod} className="card space-y-3">
            <input type="hidden" name="wod" value={b.slug} />
            <h2 className="card-title">Noter mon score</h2>
            <input className="input text-lg" name="score" required placeholder={b.type === "time" ? "Temps (ex : 4:35)" : b.type === "reps" ? "Ex : 18 tours + 7" : "Charge (kg)"} />
            <div className="grid grid-cols-2 gap-2">
              <input className="input" type="date" name="date" defaultValue={today()} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="rx" defaultChecked className="h-4 w-4 accent-red-500" /> Rx</label>
            </div>
            <input className="input" name="notes" placeholder="Notes (charge utilisée, sensations…)" />
            <button className="btn-primary w-full">Enregistrer</button>
          </form>
          <form action={scheduleWod} className="card space-y-3">
            <input type="hidden" name="wod" value={b.slug} />
            <h2 className="card-title">Programmer ce WOD</h2>
            <input className="input" type="date" name="date" defaultValue={today()} />
            <button className="btn-ghost w-full">📅 Créer la séance (chrono prêt)</button>
          </form>
        </aside>
      </div>
    </div>
  );
}

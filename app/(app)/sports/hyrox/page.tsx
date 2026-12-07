import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireUser } from "@/lib/auth";
import { HYROX_CATEGORIES, HYROX_SEGMENTS, hms, parseTime, targetSplits } from "@/lib/hyrox";
import { formatDate, today } from "@/lib/utils";
import { addHyrox, deleteHyrox } from "../actions";

type Sim = { id: string; date: string; category: string | null; kind: string | null; splits: Record<string, number>; total_sec: number; notes: string | null };

export default async function HyroxPage({ searchParams }: { searchParams: { u?: string; objectif?: string; erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const who = searchParams.u ?? user.id;
  const mine = who === user.id;
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", who).maybeSingle();
  const { data } = await supabase.from("hyrox_sims").select("*").eq("user_id", who).order("date", { ascending: false });
  const sims = (data ?? []) as Sim[];
  const best = sims.reduce<Sim | null>((b, s) => (!b || s.total_sec < b.total_sec ? s : b), null);
  const last = sims.find((s) => Object.keys(s.splits ?? {}).length > 0) ?? null;
  const goal = parseTime(searchParams.objectif) ?? (best ? Math.round(best.total_sec * 0.95) : 5400);
  const target = targetSplits(goal);
  const backUrl = mine ? "/sports/hyrox" : `/sports/hyrox?u=${who}`;
  const runs = last ? HYROX_SEGMENTS.filter((s) => "run" in s && s.run).reduce((a, s) => a + (last.splits[s.key] ?? 0), 0) : 0;

  return (
    <div className="space-y-6">
      <Link href={mine ? "/sports" : `/athletes/${who}`} className="text-sm text-zinc-400 hover:text-white">← {mine ? "Sports" : p?.full_name}</Link>
      <div>
        <h1 className="h1">🏃 Hyrox{!mine && ` — ${p?.full_name}`}</h1>
        <p className="text-sm text-zinc-400">8 × (1 km de course + 1 station). Note tes temps pour voir où tu perds du temps.</p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="label">🏆 Meilleur temps</p><p className="font-display text-3xl font-bold text-arrow-400">{best ? hms(best.total_sec) : "—"}</p>{best && <p className="text-xs text-zinc-500">{formatDate(best.date, { day: "numeric", month: "short", year: "numeric" })} · {best.kind}</p>}</div>
        <div className="card"><p className="label">Dernière : course / stations</p><p className="font-display text-3xl font-bold">{last ? `${hms(runs)} / ${hms(last.total_sec - runs)}` : "—"}</p></div>
        <form className="card space-y-2" action={backUrl}>
          {!mine && <input type="hidden" name="u" value={who} />}
          <p className="label">Objectif</p>
          <div className="flex gap-2">
            <input className="input" name="objectif" placeholder="1:25:00" defaultValue={searchParams.objectif ?? hms(goal)} />
            <button className="btn-ghost">OK</button>
          </div>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="card overflow-x-auto">
            <h2 className="card-title mb-3">Dernière course vs objectif {hms(goal)}</h2>
            {!last ? (
              <p className="text-sm text-zinc-500">Ajoute une simulation avec les temps par segment.</p>
            ) : (
              <table className="table min-w-[480px] text-sm">
                <thead>
                  <tr className="text-xs text-zinc-500"><th className="text-left">Segment</th><th>Toi</th><th>Cible</th><th>Écart</th></tr>
                </thead>
                <tbody>
                  {HYROX_SEGMENTS.map((s) => {
                    const v = last.splits[s.key];
                    const d = v != null ? v - target[s.key] : null;
                    return (
                      <tr key={s.key} className={"run" in s && s.run ? "text-zinc-400" : ""}>
                        <td className="text-left">{s.label}</td>
                        <td className="text-center font-semibold">{hms(v)}</td>
                        <td className="text-center text-zinc-500">{hms(target[s.key])}</td>
                        <td className={`text-center font-semibold ${d == null ? "" : d > 15 ? "text-arrow-400" : d < -5 ? "text-emerald-400" : "text-zinc-300"}`}>
                          {d == null ? "—" : `${d > 0 ? "+" : "−"}${hms(Math.abs(d))}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <p className="mt-2 text-xs text-zinc-500">En rouge : là où tu perds le plus de temps → priorités d&apos;entraînement.</p>
          </div>
          <div className="card">
            <h2 className="card-title mb-2">Historique</h2>
            {sims.length === 0 ? <p className="text-sm text-zinc-500">—</p> : (
              <ul className="divide-y divide-night-700 text-sm">
                {sims.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                    <span>{formatDate(s.date, { day: "numeric", month: "short", year: "numeric" })} · {s.kind} {s.category ? `· ${s.category}` : ""}{s.notes ? <span className="text-zinc-500"> · {s.notes}</span> : null}</span>
                    <span className="flex items-center gap-3">
                      <b className="font-display text-lg">{hms(s.total_sec)}</b>
                      <form action={deleteHyrox}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="back" value={backUrl} />
                        <ConfirmButton message="Supprimer ?" className="text-xs text-zinc-500 hover:text-arrow-400">✕</ConfirmButton>
                      </form>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <form action={addHyrox} className="card space-y-3">
          <input type="hidden" name="user_id" value={who} />
          <input type="hidden" name="back" value={backUrl} />
          <h2 className="card-title">Ajouter une course / simulation</h2>
          <div className="grid grid-cols-2 gap-2">
            <input className="input" type="date" name="date" defaultValue={today()} />
            <select className="input" name="kind" defaultValue="simulation">
              <option value="simulation">Simulation</option>
              <option value="course officielle">Course officielle</option>
              <option value="demi-simulation">Demi-simulation</option>
            </select>
            <select className="input" name="category" defaultValue="open">
              {HYROX_CATEGORIES.map((c) => <option key={c.slug} value={c.label}>{c.label}</option>)}
            </select>
            <input className="input" name="total" placeholder="Total (1:25:30)" />
          </div>
          <p className="text-xs text-zinc-500">Temps par segment au format 4:45 (le total se calcule tout seul si tu le laisses vide).</p>
          <div className="grid grid-cols-2 gap-2">
            {HYROX_SEGMENTS.map((s) => (
              <label key={s.key} className="text-[11px] text-zinc-400">{s.label}<input className="input mt-0.5 h-9" name={s.key} placeholder={hms(s.ref)} /></label>
            ))}
          </div>
          <input className="input" name="notes" placeholder="Notes (lieu, sensations…)" />
          <button className="btn-primary w-full">Enregistrer</button>
        </form>
      </div>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityFeed } from "@/components/ActivityFeed";
import { Avatar } from "@/components/Avatar";
import { requireUser } from "@/lib/auth";
import { sportLabel } from "@/lib/constants";
import { loadFeed } from "@/lib/feed";
import { formatTestValue, testType } from "@/lib/tests";
import { formatDate, formatMinutes } from "@/lib/utils";
import { followUser, unfollow } from "../actions";

export default async function AmiProfilPage({ params }: { params: { id: string } }) {
  const { supabase, user } = await requireUser();
  const { data: p } = await supabase.from("profiles").select("id, full_name, avatar_url, main_sport").eq("id", params.id).maybeSingle();
  if (!p) notFound();
  const [{ data: rel }, { data: st }, { data: best }, feed] = await Promise.all([
    supabase.from("follows").select("status").eq("follower_id", user.id).eq("followee_id", params.id).maybeSingle(),
    supabase.rpc("friend_stats", { p_user: params.id }),
    supabase.rpc("friend_best_tests", { p_user: params.id }),
    loadFeed(supabase, user.id, { limit: 15, userId: params.id }),
  ]);
  const stats = ((st ?? []) as { sessions_total: number; sessions_30: number; minutes_30: number; prs_30: number; followers: number; following: number; main_sport: string | null }[])[0];
  const canSee = !!stats; // je le suis (accepté), c'est moi ou je suis son coach
  const tests = ((best ?? []) as { test_type: string; best: number; date: string }[]).map((t) => ({ ...t, tt: testType(t.test_type) }));
  const groups = Array.from(new Set(tests.map((t) => t.tt.category)));

  return (
    <div className="space-y-6">
      <Link href="/amis" className="text-sm text-zinc-400 hover:text-white">← Amis</Link>

      <div className="relative overflow-hidden rounded-3xl p-6 shadow-2xl" style={{ background: "linear-gradient(120deg, rgb(var(--a)), rgb(var(--b)))" }}>
        <div className="flex flex-wrap items-center gap-5">
          <Avatar url={p.avatar_url} name={p.full_name} size={88} className="ring-4 ring-white/30" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-4xl font-bold uppercase text-white drop-shadow">{p.full_name}</h1>
            {p.main_sport && <p className="text-sm font-semibold text-white/85">{sportLabel(p.main_sport)}</p>}
            {stats && (
              <p className="mt-1 text-sm text-white/85">
                {stats.followers} abonné{Number(stats.followers) > 1 ? "s" : ""} · {stats.following} abonnement{Number(stats.following) > 1 ? "s" : ""}
              </p>
            )}
          </div>
          {params.id !== user.id &&
            (rel ? (
              <form action={unfollow}>
                <input type="hidden" name="id" value={params.id} />
                <button className="btn bg-black/30 text-white backdrop-blur hover:bg-black/45">{rel.status === "pending" ? "Demande envoyée · annuler" : "✓ Suivi · ne plus suivre"}</button>
              </form>
            ) : (
              <form action={followUser}>
                <input type="hidden" name="id" value={params.id} />
                <button className="btn bg-white text-night-950 hover:bg-white/90">+ Suivre</button>
              </form>
            ))}
        </div>
      </div>

      {!canSee ? (
        <div className="card text-sm text-zinc-300">🔒 Suis {p.full_name} (et attends qu&apos;il/elle accepte) pour voir ses records et ses séances.</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["💪", "Séances (30 j)", String(stats.sessions_30)],
              ["⏱️", "Temps (30 j)", formatMinutes(Number(stats.minutes_30)) ?? "0 min"],
              ["🏆", "Records (30 j)", String(stats.prs_30)],
              ["📅", "Séances au total", String(stats.sessions_total)],
            ].map(([i, l, v]) => (
              <div key={l} className="card">
                <p className="text-sm text-zinc-400">{i} {l}</p>
                <p className="font-display text-4xl font-bold text-white">{v}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div className="card">
              <h2 className="card-title">🏆 Ses records</h2>
              {tests.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-400">Pas encore de test enregistré (ou il/elle ne partage pas ses records).</p>
              ) : (
                <div className="mt-3 space-y-4">
                  {groups.map((g) => (
                    <div key={g}>
                      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{g}</p>
                      <ul className="mt-1 space-y-1">
                        {tests.filter((t) => t.tt.category === g).map((t) => (
                          <li key={t.test_type} className="flex items-center justify-between gap-2 text-sm">
                            <span className="text-zinc-300">{t.tt.label}</span>
                            <span>
                              <span className="font-semibold text-white">{formatTestValue(t.tt, Number(t.best))}</span>
                              <span className="ml-2 text-xs text-zinc-500">{formatDate(t.date)}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="card">
              <h2 className="card-title">🔥 Son activité</h2>
              <div className="mt-3">
                <ActivityFeed items={feed} me={user.id} empty={<p className="text-sm text-zinc-400">Rien de partagé pour l&apos;instant.</p>} />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

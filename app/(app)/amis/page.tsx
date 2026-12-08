import Link from "next/link";
import { ActivityFeed, FeedEmpty } from "@/components/ActivityFeed";
import { Avatar } from "@/components/Avatar";
import { requireUser } from "@/lib/auth";
import { loadFeed } from "@/lib/feed";
import { TEST_TYPES, formatTestValue, testType } from "@/lib/tests";
import { answerFollow, followByCode, followUser, saveSharing, unfollow } from "./actions";

type P = { id: string; full_name: string | null; avatar_url: string | null };

export default async function AmisPage({ searchParams }: { searchParams: { ok?: string; erreur?: string; t?: string } }) {
  const { supabase, user } = await requireUser();
  const [{ data: me }, { data: fw, error: fwErr }, { data: sug }] = await Promise.all([
    supabase.from("profiles").select("friend_code, share_prs, share_sessions").eq("id", user.id).single(),
    supabase.from("follows").select("follower_id, followee_id, status, created_at"),
    supabase.rpc("friend_suggestions"),
  ]);
  if (fwErr) {
    return (
      <div className="card text-sm text-zinc-300">
        La partie « Amis » n&apos;est pas encore activée : il faut lancer le fichier <code>0023_social.sql</code> dans Supabase.
      </div>
    );
  }
  const follows = (fw ?? []) as { follower_id: string; followee_id: string; status: string }[];
  const ids = Array.from(new Set(follows.flatMap((f) => [f.follower_id, f.followee_id]).filter((x) => x !== user.id)));
  const { data: ps } = ids.length ? await supabase.from("profiles").select("id, full_name, avatar_url").in("id", ids) : { data: [] };
  const prof = new Map(((ps ?? []) as P[]).map((p) => [p.id, p]));
  const P_ = (id: string) => prof.get(id) ?? { id, full_name: "Athlète", avatar_url: null };

  const requests = follows.filter((f) => f.followee_id === user.id && f.status === "pending").map((f) => P_(f.follower_id));
  const following = follows.filter((f) => f.follower_id === user.id).map((f) => ({ ...P_(f.followee_id), status: f.status }));
  const followers = follows.filter((f) => f.followee_id === user.id && f.status === "accepted").map((f) => P_(f.follower_id));
  const suggestions = (sug ?? []) as P[];
  const feed = await loadFeed(supabase, user.id, { limit: 40 });

  // Classement entre amis
  const lbTests = TEST_TYPES.filter((t) => t.slug !== "custom");
  const test = lbTests.find((t) => t.slug === searchParams.t) ?? testType("1rm_back_squat");
  const { data: lb } = await supabase.rpc("friends_leaderboard", { p_test: test.slug, p_lower_better: !test.higherIsBetter });
  const board = ((lb ?? []) as { user_id: string; full_name: string | null; avatar_url: string | null; best: number }[]).sort((a, b) =>
    test.higherIsBetter ? Number(b.best) - Number(a.best) : Number(a.best) - Number(b.best)
  );

  const row = "flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-2.5";
  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Amis</h1>
        <p className="text-sm text-zinc-400">Suis qui tu veux : tu vois passer leurs records et leurs séances, ils voient les tiens s&apos;ils te suivent.</p>
      </div>
      {searchParams.ok && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">✓ {searchParams.ok}</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title">Mon code ami</h2>
            <p className="mt-2 font-display text-5xl font-bold tracking-[0.3em] text-white">{me?.friend_code ?? "——"}</p>
            <p className="mt-1 text-xs text-zinc-400">Donne ce code à tes potes pour qu&apos;ils te suivent.</p>
            <form action={followByCode} className="mt-4 flex gap-2">
              <input name="code" className="input uppercase" placeholder="Code d'un ami" maxLength={8} required />
              <button className="btn-primary shrink-0">Suivre</button>
            </form>
          </div>

          {requests.length > 0 && (
            <div className="card border-violet-500/50">
              <h2 className="card-title">👋 Demandes reçues ({requests.length})</h2>
              <ul className="mt-3 space-y-2">
                {requests.map((p) => (
                  <li key={p.id} className={row}>
                    <Avatar url={p.avatar_url} name={p.full_name} size={36} />
                    <Link href={`/amis/${p.id}`} className="flex-1 font-semibold text-white hover:underline">{p.full_name}</Link>
                    <form action={answerFollow}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="accept" value="1" /><button className="btn-primary px-3 py-1.5 text-sm">Accepter</button></form>
                    <form action={answerFollow}><input type="hidden" name="id" value={p.id} /><button className="btn-ghost px-3 py-1.5 text-sm">Refuser</button></form>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card">
            <h2 className="card-title">Je suis ({following.length})</h2>
            {following.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-400">Personne pour l&apos;instant.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {following.map((p) => (
                  <li key={p.id} className={row}>
                    <Avatar url={p.avatar_url} name={p.full_name} size={36} />
                    <span className="flex-1">
                      <Link href={`/amis/${p.id}`} className="block font-semibold text-white hover:underline">{p.full_name}</Link>
                      {p.status === "pending" && <span className="text-xs text-amber-300">En attente d&apos;acceptation</span>}
                    </span>
                    <form action={unfollow}><input type="hidden" name="id" value={p.id} /><button className="text-xs text-zinc-500 hover:text-arrow-400">{p.status === "pending" ? "Annuler" : "Ne plus suivre"}</button></form>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <h2 className="card-title">Mes abonnés ({followers.length})</h2>
            {followers.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-400">Personne ne te suit encore.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {followers.map((p) => (
                  <li key={p.id} className={row}>
                    <Avatar url={p.avatar_url} name={p.full_name} size={36} />
                    <Link href={`/amis/${p.id}`} className="flex-1 font-semibold text-white hover:underline">{p.full_name}</Link>
                    <form action={unfollow}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="side" value="follower" /><button className="text-xs text-zinc-500 hover:text-arrow-400">Retirer</button></form>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {suggestions.length > 0 && (
            <div className="card">
              <h2 className="card-title">Suggestions</h2>
              <p className="text-xs text-zinc-400">Personnes de ton club ou suivies par le même coach.</p>
              <ul className="mt-3 space-y-2">
                {suggestions.map((p) => (
                  <li key={p.id} className={row}>
                    <Avatar url={p.avatar_url} name={p.full_name} size={36} />
                    <Link href={`/amis/${p.id}`} className="flex-1 font-semibold text-white hover:underline">{p.full_name}</Link>
                    <form action={followUser}><input type="hidden" name="id" value={p.id} /><button className="btn-ghost px-3 py-1.5 text-sm">+ Suivre</button></form>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form action={saveSharing} className="card space-y-2">
            <h2 className="card-title">🔒 Ce que je partage</h2>
            <label className="flex items-center gap-2 text-sm text-zinc-200">
              <input type="checkbox" name="share_prs" defaultChecked={me?.share_prs ?? true} className="accent-arrow-500" /> Mes records battus (tests, WODs, 1RM estimés)
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-200">
              <input type="checkbox" name="share_sessions" defaultChecked={me?.share_sessions ?? true} className="accent-arrow-500" /> Mes séances faites (titre, durée, RPE)
            </label>
            <p className="text-xs text-zinc-500">Seules les personnes que tu as acceptées le voient (et ton coach). Ta forme, ta santé, ton poids et ta nutrition ne sont jamais partagés.</p>
            <button className="btn-ghost text-sm">Enregistrer</button>
          </form>
        </div>

        <div className="space-y-6">
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card-title">🏅 Classement entre amis</h2>
              <form action="/amis" className="flex gap-2">
                <select name="t" defaultValue={test.slug} className="input w-auto py-1.5 text-sm">
                  {lbTests.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
                </select>
                <button className="btn-ghost px-3 py-1.5 text-sm">OK</button>
              </form>
            </div>
            {board.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-400">Personne n&apos;a encore de résultat sur ce test. <Link href="/records" className="text-arrow-400 hover:underline">Ajoute le tien</Link></p>
            ) : (
              <ol className="mt-3 space-y-1.5">
                {board.map((b, i) => (
                  <li key={b.user_id} className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${b.user_id === user.id ? "bg-arrow-600/15" : ""}`}>
                    <span className="w-6 text-center font-display text-lg font-bold text-zinc-400">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
                    <Avatar url={b.avatar_url} name={b.full_name} size={30} />
                    {b.user_id === user.id ? <span className="flex-1 text-sm text-white">Toi</span> : <Link href={`/amis/${b.user_id}`} className="flex-1 text-sm text-white hover:underline">{b.full_name}</Link>}
                    <span className="font-semibold text-white">{formatTestValue(test, Number(b.best))}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="card">
            <h2 className="card-title">🔥 Fil d&apos;activité</h2>
            <div className="mt-3">
              <ActivityFeed items={feed} me={user.id} empty={<FeedEmpty />} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

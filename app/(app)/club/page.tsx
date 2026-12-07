import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireUser } from "@/lib/auth";
import { clubFollow, createClub, joinClub, leaveClub, removeClubMember, setClubRole } from "../sports/actions";

type Club = { id: string; name: string; city: string | null; owner_id: string; invite_code: string };
type Member = { club_id: string; user_id: string; club_role: string; profiles: { full_name: string | null; avatar_url: string | null; role: string } | null };

const ROLE = { athlete: "Athlète", coach: "Coach", manager: "Responsable" } as Record<string, string>;

export default async function ClubPage({ searchParams }: { searchParams: { ok?: string; erreur?: string } }) {
  const { supabase, user, isStaff } = await requireUser();
  const { data: mm } = await supabase.from("club_members").select("club_id").eq("user_id", user.id);
  const ids = ((mm ?? []) as { club_id: string }[]).map((m) => m.club_id);
  const { data: cl } = ids.length ? await supabase.from("clubs").select("*").in("id", ids) : { data: [] };
  const clubs = (cl ?? []) as Club[];
  const { data: mem } = ids.length ? await supabase.from("club_members").select("club_id, user_id, club_role, profiles(full_name, avatar_url, role)").in("club_id", ids) : { data: [] };
  const members = (mem ?? []) as unknown as Member[];
  const { data: links } = await supabase.from("coach_athletes").select("athlete_id").eq("coach_id", user.id);
  const followed = new Set(((links ?? []) as { athlete_id: string }[]).map((l) => l.athlete_id));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/sports" className="text-sm text-zinc-400 hover:text-white">← Sports</Link>
      <div>
        <h1 className="h1">🏟️ Mon club</h1>
        <p className="text-sm text-zinc-400">Un espace commun pour plusieurs coachs et leurs athlètes. Chaque coach peut suivre les athlètes du club en 1 clic.</p>
      </div>
      {searchParams.ok && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">✓ {searchParams.ok}</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      {clubs.map((c) => {
        const list = members.filter((m) => m.club_id === c.id);
        const me = list.find((m) => m.user_id === user.id);
        const manager = c.owner_id === user.id || me?.club_role === "manager";
        const canCoach = me?.club_role === "coach" || me?.club_role === "manager";
        const coaches = list.filter((m) => m.club_role !== "athlete");
        const athletes = list.filter((m) => m.club_role === "athlete");
        return (
          <div key={c.id} className="card space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl font-bold uppercase">{c.name}</h2>
                <p className="text-sm text-zinc-400">{[c.city, `${coaches.length} coach(s)`, `${athletes.length} athlète(s)`].filter(Boolean).join(" · ")}</p>
              </div>
              <p className="text-sm text-zinc-300">
                Code d&apos;invitation : <span className="font-display text-2xl font-bold tracking-[0.3em] text-arrow-400">{c.invite_code}</span>
              </p>
            </div>
            {[{ title: "Encadrement", list: coaches }, { title: "Athlètes", list: athletes }].map((g) => (
              <div key={g.title}>
                <p className="label">{g.title}</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {g.list.map((m) => (
                    <li key={m.user_id} className="flex items-center gap-2 rounded-lg border border-night-600 p-2 text-sm">
                      <Avatar url={m.profiles?.avatar_url} name={m.profiles?.full_name} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{m.profiles?.full_name ?? "Membre"}{m.user_id === user.id ? " (toi)" : ""}</span>
                        <span className="text-xs text-zinc-500">{ROLE[m.club_role]}</span>
                      </span>
                      {canCoach && isStaff && m.club_role === "athlete" && m.user_id !== user.id && (
                        followed.has(m.user_id) ? (
                          <Link href={`/athletes/${m.user_id}`} className="text-xs text-emerald-400">✓ Suivi</Link>
                        ) : (
                          <form action={clubFollow}>
                            <input type="hidden" name="club_id" value={c.id} />
                            <input type="hidden" name="user_id" value={m.user_id} />
                            <button className="btn-ghost px-2 py-1 text-xs">Suivre</button>
                          </form>
                        )
                      )}
                      {manager && m.user_id !== c.owner_id && (
                        <details className="relative">
                          <summary className="cursor-pointer list-none px-1 text-zinc-500">⋯</summary>
                          <div className="absolute right-0 z-10 mt-1 w-44 space-y-1 rounded-lg border border-night-600 bg-night-900 p-2">
                            {["athlete", "coach", "manager"].filter((r) => r !== m.club_role).map((r) => (
                              <form key={r} action={setClubRole}>
                                <input type="hidden" name="club_id" value={c.id} />
                                <input type="hidden" name="user_id" value={m.user_id} />
                                <input type="hidden" name="club_role" value={r} />
                                <button className="w-full rounded px-2 py-1 text-left text-xs hover:bg-night-800">Passer {ROLE[r].toLowerCase()}</button>
                              </form>
                            ))}
                            <form action={removeClubMember}>
                              <input type="hidden" name="club_id" value={c.id} />
                              <input type="hidden" name="user_id" value={m.user_id} />
                              <button className="w-full rounded px-2 py-1 text-left text-xs text-arrow-400 hover:bg-night-800">Retirer du club</button>
                            </form>
                          </div>
                        </details>
                      )}
                    </li>
                  ))}
                  {g.list.length === 0 && <li className="text-sm text-zinc-500">Personne pour l&apos;instant : partage le code.</li>}
                </ul>
              </div>
            ))}
            {c.owner_id !== user.id && (
              <form action={leaveClub}>
                <input type="hidden" name="club_id" value={c.id} />
                <ConfirmButton message={`Quitter ${c.name} ?`} className="text-xs text-zinc-500 hover:text-arrow-400">Quitter le club</ConfirmButton>
              </form>
            )}
            <p className="text-xs text-zinc-500">
              Pour qu&apos;un membre devienne coach dans l&apos;appli (onglet Athlètes, programmation), l&apos;admin doit aussi lui donner le rôle « coach » dans Admin.
            </p>
          </div>
        );
      })}

      <div className="grid gap-6 md:grid-cols-2">
        <form action={joinClub} className="card space-y-3">
          <h2 className="card-title">Rejoindre un club</h2>
          <input className="input uppercase tracking-[0.3em]" name="code" maxLength={6} placeholder="CODE" required />
          <button className="btn-primary w-full">Rejoindre</button>
        </form>
        {isStaff && (
          <form action={createClub} className="card space-y-3">
            <h2 className="card-title">Créer un club</h2>
            <input className="input" name="name" placeholder="Nom du club" required />
            <input className="input" name="city" placeholder="Ville" />
            <button className="btn-ghost w-full">Créer</button>
          </form>
        )}
      </div>
    </div>
  );
}

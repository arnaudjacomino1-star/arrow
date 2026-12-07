import Link from "next/link";
import { notFound } from "next/navigation";
import { CoachNotes } from "@/components/CoachNotes";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LevelSelect } from "@/components/LevelSelect";
import { requireStaff } from "@/lib/auth";
import { ATTENDANCE_STATUS, levelInfo } from "@/lib/constants";
import type { CoachNote, Profile, RosterMember } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { deleteRosterMember, linkRosterToAccount, updateRosterMember } from "../../actions";

export default async function ElevePage({ params }: { params: { id: string } }) {
  const { supabase, user } = await requireStaff();
  const { data } = await supabase.from("roster_members").select("*").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  const eleve = data as RosterMember;
  const lvl = eleve.level ? levelInfo(eleve.level) : null;

  const [{ data: gr }, { data: att }, { data: nt }, { data: links }] = await Promise.all([
    supabase.from("group_roster").select("training_groups(id, name)").eq("roster_id", eleve.id),
    supabase.from("roster_attendance").select("status, comment, group_sessions(title, date, training_groups(name))").eq("roster_id", eleve.id),
    supabase.from("coach_notes").select("*").eq("roster_id", eleve.id).order("created_at", { ascending: false }),
    supabase.from("coach_athletes").select("athlete_id").eq("coach_id", user.id),
  ]);
  const groups = ((gr ?? []) as unknown as { training_groups: { id: string; name: string } | null }[])
    .map((g) => g.training_groups)
    .filter((g): g is { id: string; name: string } => !!g);
  type Row = { status: string; comment: string | null; group_sessions: { title: string; date: string; training_groups: { name: string } | null } | null };
  const history = ((att ?? []) as unknown as Row[])
    .filter((a) => a.group_sessions)
    .sort((a, b) => (b.group_sessions!.date > a.group_sessions!.date ? 1 : -1));
  const counts = ATTENDANCE_STATUS.map((s) => ({ ...s, n: history.filter((h) => h.status === s.slug).length }));
  const ids = (links ?? []).map((l: { athlete_id: string }) => l.athlete_id);
  const { data: ap } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids).order("full_name") : { data: [] };
  const accounts = (ap ?? []) as Profile[];

  return (
    <div className="space-y-6">
      <Link href="/athletes" className="text-sm text-zinc-400 hover:text-white">← Mes athlètes</Link>
      <div>
        <div className="mb-1 flex items-center gap-2">
          {lvl && <span className="chip gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: lvl.color }} />{lvl.label}</span>}
          <span className="chip">Élève sans compte</span>
        </div>
        <h1 className="h1">{eleve.full_name}</h1>
        {groups.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {groups.map((g) => <Link key={g.id} href={`/athletes/groupes/${g.id}`} className="chip hover:border-arrow-500">{g.name}</Link>)}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card-title">Présences et retours</h2>
              <div className="flex flex-wrap gap-2 text-xs">
                {counts.map((c) => <span key={c.slug} className="chip gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.label} {c.n}</span>)}
              </div>
            </div>
            {history.length === 0 ? <p className="mt-3 text-sm text-zinc-500">Aucun appel pour l&apos;instant.</p> : (
              <ul className="mt-3 divide-y divide-night-700 text-sm">
                {history.map((h, i) => {
                  const st = ATTENDANCE_STATUS.find((x) => x.slug === h.status);
                  return (
                    <li key={i} className="py-2">
                      <div className="flex justify-between">
                        <span>
                          <span className="font-semibold">{h.group_sessions!.title}</span>
                          <span className="text-zinc-500"> · {h.group_sessions!.training_groups?.name} · {formatDate(h.group_sessions!.date)}</span>
                        </span>
                        <span style={{ color: st?.color }}>{st?.label}</span>
                      </div>
                      {h.comment && <p className="mt-1 text-zinc-400">💬 {h.comment}</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <CoachNotes notes={(nt ?? []) as CoachNote[]} rosterId={eleve.id} back={`/athletes/eleves/${eleve.id}`} />
        </div>

        <aside className="space-y-6">
          <form action={updateRosterMember} className="card space-y-3">
            <input type="hidden" name="roster_id" value={eleve.id} />
            <h2 className="card-title">Infos</h2>
            <input className="input" name="full_name" defaultValue={eleve.full_name} required />
            <LevelSelect defaultValue={eleve.level} />
            <input className="input" name="birth_year" inputMode="numeric" defaultValue={eleve.birth_year ?? ""} placeholder="Année de naissance" />
            <input className="input" name="parent_contact" defaultValue={eleve.parent_contact ?? ""} placeholder="Contact parent (tél. / email)" />
            <button className="btn-primary w-full">Enregistrer</button>
          </form>

          <form action={linkRosterToAccount} className="card space-y-3">
            <input type="hidden" name="roster_id" value={eleve.id} />
            <h2 className="card-title">L&apos;élève a créé son compte ?</h2>
            {accounts.length === 0 ? (
              <p className="text-sm text-zinc-500">Ajoute d&apos;abord son compte à tes athlètes (par email ou code coach), puis reviens ici.</p>
            ) : (
              <>
                <select className="input" name="athlete_id" required defaultValue="">
                  <option value="" disabled>Choisir son compte…</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
                </select>
                <p className="text-xs text-zinc-500">Ses groupes, présences, retours et notes seront transférés sur son compte, puis cette fiche sera supprimée.</p>
                <button className="btn-ghost w-full">Relier au compte</button>
              </>
            )}
          </form>

          <form action={deleteRosterMember}>
            <input type="hidden" name="roster_id" value={eleve.id} />
            <ConfirmButton message={`Supprimer ${eleve.full_name} et tout son historique ?`} className="btn-danger w-full">Supprimer l&apos;élève</ConfirmButton>
          </form>
        </aside>
      </div>
    </div>
  );
}

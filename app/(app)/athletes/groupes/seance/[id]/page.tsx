import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireStaff } from "@/lib/auth";
import { ATTENDANCE_STATUS, levelInfo } from "@/lib/constants";
import type { Attendance, GroupSession, Profile, RosterMember, TrainingGroup } from "@/lib/types";
import { deleteGroupSession, saveAttendance } from "../../../actions";

export default async function GroupSessionPage({ params, searchParams }: { params: { id: string }; searchParams: { ok?: string } }) {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("group_sessions").select("*, training_groups(*)").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  const session = data as GroupSession & { training_groups: TrainingGroup };
  const group = session.training_groups;

  const [{ data: mem }, { data: att }, { data: gr }, { data: ratt }] = await Promise.all([
    supabase.from("group_members").select("athlete_id").eq("group_id", group.id),
    supabase.from("attendance").select("*").eq("group_session_id", session.id),
    supabase.from("group_roster").select("roster_members(*)").eq("group_id", group.id),
    supabase.from("roster_attendance").select("*").eq("group_session_id", session.id),
  ]);
  const roster = ((gr ?? []) as unknown as { roster_members: RosterMember | null }[])
    .map((r) => r.roster_members)
    .filter((r): r is RosterMember => !!r)
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
  const rosterAtt = (ratt ?? []) as { roster_id: string; status: string; comment: string | null }[];
  const attendance = (att ?? []) as Attendance[];
  const ids = Array.from(new Set([...(mem ?? []).map((m: { athlete_id: string }) => m.athlete_id), ...attendance.map((a) => a.athlete_id)]));
  const { data: profs } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids).order("full_name") : { data: [] };
  const people = (profs ?? []) as Profile[];
  const allAtt = [...attendance.map((a) => a.status as string), ...rosterAtt.map((a) => a.status)];
  const counts = ATTENDANCE_STATUS.map((s) => ({ ...s, n: allAtt.filter((x) => x === s.slug).length }));

  return (
    <div className="space-y-6">
      <Link href={`/athletes/groupes/${group.id}`} className="text-sm text-zinc-400 hover:text-white">← {group.name}</Link>

      <form action={saveAttendance} className="space-y-6">
        <input type="hidden" name="group_session_id" value={session.id} />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex-1">
            <input name="title" defaultValue={session.title} className="h1 w-full bg-transparent outline-none focus:text-arrow-400" />
            <div className="mt-2 flex gap-2">
              <input className="input w-44" type="date" name="date" defaultValue={session.date} />
              <input className="input w-32" type="time" name="start_time" defaultValue={session.start_time?.slice(0, 5) ?? ""} />
            </div>
          </div>
          {allAtt.length > 0 && (
            <div className="flex gap-3 text-sm">
              {counts.map((c) => (
                <span key={c.slug} className="chip gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.label} {c.n}</span>
              ))}
            </div>
          )}
        </div>
        {searchParams.ok && <p className="text-sm text-emerald-400">Fiche enregistrée.</p>}

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="card overflow-x-auto">
            <h2 className="card-title">Fiche de présence & retours individuels</h2>
            {people.length + roster.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">Ce groupe n&apos;a pas encore de membres.</p>
            ) : (
              <ul className="mt-4 divide-y divide-night-700">
                {people.map((p) => {
                  const a = attendance.find((x) => x.athlete_id === p.id);
                  return (
                    <li key={p.id} className="grid gap-2 py-3 md:grid-cols-[180px_auto_1fr] md:items-center">
                      <input type="hidden" name="athlete" value={p.id} />
                      <Link href={`/athletes/${p.id}`} className="font-semibold hover:text-arrow-400">{p.full_name}</Link>
                      <div className="flex flex-wrap gap-1">
                        {ATTENDANCE_STATUS.map((st) => (
                          <label
                            key={st.slug}
                            className="cursor-pointer rounded-md border border-night-600 px-2 py-1 text-xs font-semibold text-zinc-400 has-[:checked]:text-white"
                          >
                            <input
                              type="radio"
                              name={`status_${p.id}`}
                              value={st.slug}
                              defaultChecked={(a?.status ?? "present") === st.slug}
                              className="mr-1"
                              style={{ accentColor: st.color }}
                            />
                            {st.label}
                          </label>
                        ))}
                      </div>
                      <input className="input py-1.5" name={`comment_${p.id}`} defaultValue={a?.comment ?? ""} placeholder="Retour individuel (attitude, progrès, point à travailler…)" />
                    </li>
                  );
                })}
                {roster.map((r) => {
                  const a = rosterAtt.find((x) => x.roster_id === r.id);
                  const lvl = r.level ? levelInfo(r.level) : null;
                  return (
                    <li key={r.id} className="grid gap-2 py-3 md:grid-cols-[180px_auto_1fr] md:items-center">
                      <input type="hidden" name="roster" value={r.id} />
                      <Link href={`/athletes/eleves/${r.id}`} className="flex items-center gap-2 font-semibold hover:text-arrow-400">
                        {lvl && <span className="h-2.5 w-2.5 rounded-full ring-1 ring-white/20" style={{ background: lvl.color }} title={lvl.label} />}
                        {r.full_name}
                      </Link>
                      <div className="flex flex-wrap gap-1">
                        {ATTENDANCE_STATUS.map((st) => (
                          <label key={st.slug} className="cursor-pointer rounded-md border border-night-600 px-2 py-1 text-xs font-semibold text-zinc-400 has-[:checked]:text-white">
                            <input
                              type="radio"
                              name={`status_r_${r.id}`}
                              value={st.slug}
                              defaultChecked={(a?.status ?? "present") === st.slug}
                              className="mr-1"
                              style={{ accentColor: st.color }}
                            />
                            {st.label}
                          </label>
                        ))}
                      </div>
                      <input className="input py-1.5" name={`comment_r_${r.id}`} defaultValue={a?.comment ?? ""} placeholder="Retour individuel (attitude, progrès, point à travailler…)" />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="space-y-4">
            <div className="card space-y-3">
              <h2 className="card-title">Contenu de la séance</h2>
              <textarea className="input min-h-[140px]" name="plan" defaultValue={session.plan ?? ""} placeholder="Échauffement, ateliers, jeu…" />
              <h2 className="card-title pt-2">Bilan du coach</h2>
              <textarea className="input min-h-[100px]" name="coach_notes" defaultValue={session.coach_notes ?? ""} placeholder="Ce qui a marché, à refaire, à adapter…" />
            </div>
            <button className="btn-primary w-full py-3">Enregistrer la fiche</button>
          </div>
        </div>
      </form>

      <form action={deleteGroupSession}>
        <input type="hidden" name="group_session_id" value={session.id} />
        <input type="hidden" name="group_id" value={group.id} />
        <ConfirmButton message="Supprimer cette séance et sa fiche de présence ?">Supprimer la séance</ConfirmButton>
      </form>
    </div>
  );
}

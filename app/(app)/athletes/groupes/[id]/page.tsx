import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LevelSelect } from "@/components/LevelSelect";
import { requireStaff } from "@/lib/auth";
import { levelInfo, sportLabel } from "@/lib/constants";
import type { GroupSession, Profile, RosterMember, TrainingGroup } from "@/lib/types";
import { formatDate, today } from "@/lib/utils";
import {
  addMember,
  addRosterToGroup,
  createGroupSession,
  createRosterMember,
  deleteGroup,
  removeMember,
  removeRosterFromGroup,
} from "../../actions";

export default async function GroupPage({ params }: { params: { id: string } }) {
  const { supabase, user } = await requireStaff();
  const { data: g } = await supabase.from("training_groups").select("*").eq("id", params.id).maybeSingle();
  if (!g) notFound();
  const group = g as TrainingGroup;
  const t = today();

  const [{ data: mem }, { data: links }, { data: gs }, { data: gr }, { data: myRoster }] = await Promise.all([
    supabase.from("group_members").select("athlete_id").eq("group_id", group.id),
    supabase.from("coach_athletes").select("athlete_id").eq("coach_id", user.id),
    supabase.from("group_sessions").select("*, attendance(status), roster_attendance(status)").eq("group_id", group.id).order("date", { ascending: false }),
    supabase.from("group_roster").select("roster_id").eq("group_id", group.id),
    supabase.from("roster_members").select("*").eq("coach_id", user.id).order("full_name"),
  ]);
  const memberIds = (mem ?? []).map((m: { athlete_id: string }) => m.athlete_id);
  const myAthleteIds = (links ?? []).map((l: { athlete_id: string }) => l.athlete_id);
  const allIds = Array.from(new Set([...memberIds, ...myAthleteIds]));
  const { data: profs } = allIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", allIds).order("full_name") : { data: [] };
  const people = (profs ?? []) as Profile[];
  const members = people.filter((p) => memberIds.includes(p.id));
  const candidates = people.filter((p) => myAthleteIds.includes(p.id) && !memberIds.includes(p.id));

  const rosterIds = (gr ?? []).map((r: { roster_id: string }) => r.roster_id);
  const roster = (myRoster ?? []) as RosterMember[];
  const rosterIn = roster.filter((r) => rosterIds.includes(r.id));
  const rosterOut = roster.filter((r) => !rosterIds.includes(r.id));
  const total = members.length + rosterIn.length;

  const sessions = (gs ?? []) as (GroupSession & { attendance: { status: string }[]; roster_attendance: { status: string }[] })[];

  return (
    <div className="space-y-6">
      <Link href="/athletes" className="text-sm text-zinc-400 hover:text-white">← Mes athlètes</Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h1">{group.name}</h1>
          <p className="text-zinc-400">{[sportLabel(group.sport), `${total} membre(s)`, group.description].filter(Boolean).join(" · ")}</p>
        </div>
        <form action={deleteGroup}>
          <input type="hidden" name="group_id" value={group.id} />
          <ConfirmButton message={`Supprimer le groupe « ${group.name} » et ses fiches de présence ?`}>Supprimer le groupe</ConfirmButton>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="space-y-6">
          <div className="card">
            <h2 className="card-title">Séances collectives & présences</h2>
            {sessions.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">Aucune séance. Crée la première à droite.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {sessions.map((s) => {
                  const all = [...s.attendance, ...s.roster_attendance];
                  const present = all.filter((a) => a.status === "present" || a.status === "retard").length;
                  return (
                    <li key={s.id}>
                      <Link href={`/athletes/groupes/seance/${s.id}`} className="flex items-center justify-between rounded-lg border border-night-600 bg-night-950/50 px-3 py-2.5 hover:border-arrow-500">
                        <span>
                          <span className="block font-semibold">{s.title}</span>
                          <span className="text-xs text-zinc-400">
                            {formatDate(s.date, { weekday: "short", day: "numeric", month: "short" })}
                            {s.start_time ? ` · ${s.start_time.slice(0, 5)}` : ""}
                          </span>
                        </span>
                        <span className={`text-sm ${all.length ? "text-emerald-400" : s.date <= t ? "text-arrow-400" : "text-zinc-500"}`}>
                          {all.length ? `${present}/${all.length} présents` : s.date <= t ? "Appel à faire" : "À venir"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card">
            <h2 className="card-title">Membres ({total})</h2>
            {total === 0 ? <p className="mt-2 text-sm text-zinc-500">Aucun membre. Ajoute des élèves ci-dessous.</p> : (
              <ul className="mt-3 divide-y divide-night-700">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                    <Link href={`/athletes/${m.id}`} className="font-semibold hover:text-arrow-400">{m.full_name}</Link>
                    <form action={removeMember}>
                      <input type="hidden" name="group_id" value={group.id} />
                      <input type="hidden" name="athlete_id" value={m.id} />
                      <button className="text-xs text-zinc-500 hover:text-arrow-400">Retirer</button>
                    </form>
                  </li>
                ))}
                {rosterIn.map((r) => {
                  const lvl = r.level ? levelInfo(r.level) : null;
                  return (
                    <li key={r.id} className="flex items-center justify-between py-2 text-sm">
                      <Link href={`/athletes/eleves/${r.id}`} className="flex items-center gap-2 font-semibold hover:text-arrow-400">
                        {lvl && <span className="h-2.5 w-2.5 rounded-full ring-1 ring-white/20" style={{ background: lvl.color }} title={lvl.label} />}
                        {r.full_name}
                        <span className="text-xs font-normal text-zinc-500">sans compte</span>
                      </Link>
                      <form action={removeRosterFromGroup}>
                        <input type="hidden" name="group_id" value={group.id} />
                        <input type="hidden" name="roster_id" value={r.id} />
                        <button className="text-xs text-zinc-500 hover:text-arrow-400">Retirer</button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            )}

            <form action={createRosterMember} className="mt-4 space-y-2 border-t border-night-700 pt-4">
              <input type="hidden" name="group_id" value={group.id} />
              <p className="label">Ajouter un élève sans compte</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input className="input" name="full_name" placeholder="Prénom et nom" required />
                <LevelSelect />
                <input className="input" name="birth_year" inputMode="numeric" placeholder="Année de naissance (optionnel)" />
                <input className="input" name="parent_contact" placeholder="Contact parent (optionnel)" />
              </div>
              <button className="btn-primary">Ajouter l&apos;élève</button>
            </form>

            {rosterOut.length > 0 && (
              <form action={addRosterToGroup} className="mt-4 space-y-2 border-t border-night-700 pt-4">
                <input type="hidden" name="group_id" value={group.id} />
                <p className="label">Élèves sans compte d&apos;autres groupes</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {rosterOut.map((r) => (
                    <label key={r.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-night-600 px-2.5 py-1.5 text-sm has-[:checked]:border-arrow-500">
                      <input type="checkbox" name="roster_id" value={r.id} className="accent-red-500" /> {r.full_name}
                    </label>
                  ))}
                </div>
                <button className="btn-ghost">Ajouter au groupe</button>
              </form>
            )}

            {candidates.length > 0 && (
              <form action={addMember} className="mt-4 space-y-2 border-t border-night-700 pt-4">
                <input type="hidden" name="group_id" value={group.id} />
                <p className="label">Athlètes avec un compte</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {candidates.map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-night-600 px-2.5 py-1.5 text-sm has-[:checked]:border-arrow-500">
                      <input type="checkbox" name="athlete_id" value={c.id} className="accent-red-500" /> {c.full_name}
                    </label>
                  ))}
                </div>
                <button className="btn-ghost">Ajouter au groupe</button>
              </form>
            )}
          </div>
        </section>

        <form action={createGroupSession} className="card h-fit space-y-3">
          <input type="hidden" name="group_id" value={group.id} />
          <h2 className="card-title">Nouvelle séance collective</h2>
          <input className="input" name="title" placeholder="Ex : Entraînement mercredi" required />
          <div className="grid grid-cols-2 gap-2">
            <input className="input" name="date" type="date" defaultValue={t} required />
            <input className="input" name="start_time" type="time" />
          </div>
          <textarea className="input min-h-[100px]" name="plan" placeholder="Contenu prévu (échauffement, ateliers, jeu…)" />
          <button className="btn-primary w-full">Créer et faire l&apos;appel</button>
        </form>
      </div>
    </div>
  );
}

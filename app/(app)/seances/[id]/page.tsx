import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LiveForm } from "@/components/LiveForm";
import { SetTracker } from "@/components/SetTracker";
import { requireUser } from "@/lib/auth";
import { SESSION_STATUS, SPORTS, sportLabel, statusInfo } from "@/lib/constants";
import type { Profile, SessionComment, SessionExercise, TrainingGroup, WorkoutSession } from "@/lib/types";
import { formatDate, today } from "@/lib/utils";
import {
  addComment,
  addSessionExercise,
  deleteComment,
  deleteSession,
  sendSessionTo,
  duplicateSession,
  removeSessionExercise,
  toggleExerciseDone,
  updateSession,
  updateSessionExercise,
} from "../actions";

export default async function SeancePage({ params, searchParams }: { params: { id: string }; searchParams: { envoye?: string } }) {
  const { supabase, user, isStaff } = await requireUser();
  const { data } = await supabase.from("workout_sessions").select("*").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  const s = data as WorkoutSession;

  const { data: exData } = await supabase
    .from("session_exercises")
    .select("*, exercises(id, name)")
    .eq("session_id", s.id)
    .order("position");
  const items = (exData ?? []) as SessionExercise[];

  // Exercices du catalogue proposés : ceux du sport de la séance en premier
  const { data: catalogue } = await supabase.from("exercises").select("id, name, sports").order("name");
  const all = (catalogue ?? []) as { id: string; name: string; sports: string[] }[];
  const matching = s.sport ? all.filter((e) => e.sports.includes(s.sport!)) : [];
  const others = s.sport ? all.filter((e) => !e.sports.includes(s.sport!)) : all;
  const doneCount = items.filter((i) => i.done).length;
  const isMine = s.user_id === user.id;

  // Retours + noms des personnes concernées
  const { data: cm } = await supabase.from("session_comments").select("*").eq("session_id", s.id).order("created_at");
  const comments = (cm ?? []) as SessionComment[];
  const peopleIds = Array.from(new Set([s.user_id, s.created_by, ...comments.map((c) => c.author_id)].filter(Boolean) as string[]));
  const { data: pp } = await supabase.from("profiles").select("id, full_name, role").in("id", peopleIds);
  const people = (pp ?? []) as Profile[];
  const nameOf = (id: string | null | undefined) => (id === user.id ? "Toi" : people.find((p) => p.id === id)?.full_name ?? "Coach");
  const programmedBy = s.created_by && s.created_by !== s.user_id ? s.created_by : null;

  // Pour le coach : ses athlètes et ses groupes (envoi de la séance)
  let myAthletes: Profile[] = [];
  let myGroups: TrainingGroup[] = [];
  if (isStaff) {
    const { data: links } = await supabase.from("coach_athletes").select("athlete_id").eq("coach_id", user.id);
    const ids = (links ?? []).map((l: { athlete_id: string }) => l.athlete_id);
    if (ids.length) {
      const { data: ap } = await supabase.from("profiles").select("id, full_name").in("id", ids).order("full_name");
      myAthletes = (ap ?? []) as Profile[];
    }
    const { data: gr } = await supabase.from("training_groups").select("*").eq("coach_id", user.id).order("name");
    myGroups = (gr ?? []) as TrainingGroup[];
  }

  return (
    <div className="space-y-6">
      {isMine ? (
        <Link href={`/seances?d=${s.date}`} className="text-sm text-zinc-400 hover:text-white">← Calendrier</Link>
      ) : (
        <Link href={`/athletes/${s.user_id}`} className="text-sm text-zinc-400 hover:text-white">← {nameOf(s.user_id)}</Link>
      )}
      {searchParams.envoye && (
        <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {searchParams.envoye === "0" ? "Choisis au moins un athlète ou un groupe." : `Séance envoyée à ${searchParams.envoye} athlète(s).`}
        </p>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider" style={{ color: statusInfo(s.status).color }}>
            {statusInfo(s.status).label} · {formatDate(s.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
          <h1 className="h1">{s.title}</h1>
          <p className="text-zinc-400">
            {[
              s.sport ? sportLabel(s.sport) : null,
              !isMine ? `Séance de ${nameOf(s.user_id)}` : null,
              programmedBy ? `Programmée par ${nameOf(programmedBy)}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={duplicateSession} className="flex gap-2">
            <input type="hidden" name="id" value={s.id} />
            <input className="input w-40" type="date" name="date" defaultValue={today()} />
            <button className="btn-ghost">Dupliquer</button>
          </form>
          <form action={deleteSession}>
            <input type="hidden" name="id" value={s.id} />
            <ConfirmButton message="Supprimer cette séance ?">Supprimer</ConfirmButton>
          </form>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-6">
          <div className="card">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="card-title">Exercices</h2>
              {items.length > 0 && <span className="text-sm text-zinc-400">{doneCount}/{items.length} faits</span>}
            </div>
            {items.length === 0 ? (
              <p className="text-sm text-zinc-500">Ajoute ton premier exercice ci-dessous.</p>
            ) : (
              <ol className="space-y-2">
                {items.map((it, i) => (
                  <li key={it.id} className={`rounded-lg border px-3 py-2.5 ${it.done ? "border-emerald-600/40 bg-emerald-600/10" : "border-night-600 bg-night-950/50"}`}>
                    <div className="flex items-center gap-3">
                    <form action={toggleExerciseDone}>
                      <input type="hidden" name="id" value={it.id} />
                      <input type="hidden" name="session_id" value={s.id} />
                      <input type="hidden" name="done" value={String(it.done)} />
                      <button
                        aria-label={it.done ? "Marquer non fait" : "Marquer fait"}
                        className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm font-bold ${it.done ? "border-emerald-500 bg-emerald-500 text-night-950" : "border-night-500 text-zinc-500 hover:border-emerald-500"}`}
                      >
                        {it.done ? "✓" : i + 1}
                      </button>
                    </form>
                    <div className="min-w-0 flex-1">
                      {it.exercises ? (
                        <Link href={`/catalogue/${it.exercises.id}`} className="font-semibold hover:text-arrow-400">{it.exercises.name}</Link>
                      ) : (
                        <span className="font-semibold">{it.custom_name ?? "Exercice supprimé"}</span>
                      )}
                      <p className="text-sm text-zinc-400">
                        {[
                          it.sets && it.reps ? `${it.sets} × ${it.reps}` : it.sets ? `${it.sets} séries` : it.reps,
                          it.load ? `prévu ${it.load}` : null,
                          it.rest_sec ? `récup ${it.rest_sec} s` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {it.notes && <p className="text-xs text-zinc-500">{it.notes}</p>}
                    </div>
                    <form action={removeSessionExercise}>
                      <input type="hidden" name="id" value={it.id} />
                      <input type="hidden" name="session_id" value={s.id} />
                      <button className="text-zinc-500 hover:text-arrow-400" aria-label="Retirer">✕</button>
                    </form>
                    </div>
                    <details className="mt-2">
                      <summary className="cursor-pointer select-none text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-white">✎ Modifier le prévu</summary>
                      <LiveForm action={updateSessionExercise} reset={false} className="mt-2 space-y-2 rounded-lg border border-night-600 p-3">
                        <input type="hidden" name="id" value={it.id} />
                        <input type="hidden" name="session_id" value={s.id} />
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <label className="text-xs text-zinc-400">Séries<input className="input mt-1" name="sets" inputMode="numeric" defaultValue={it.sets ?? ""} /></label>
                          <label className="text-xs text-zinc-400">Reps<input className="input mt-1" name="reps" defaultValue={it.reps ?? ""} /></label>
                          <label className="text-xs text-zinc-400">Charge prévue<input className="input mt-1" name="load" defaultValue={it.load ?? ""} /></label>
                          <label className="text-xs text-zinc-400">Récup (s)<input className="input mt-1" name="rest_sec" inputMode="numeric" defaultValue={it.rest_sec ?? ""} /></label>
                        </div>
                        <input className="input" name="notes" placeholder="Notes" defaultValue={it.notes ?? ""} />
                        <button className="btn-primary">Enregistrer</button>
                      </LiveForm>
                    </details>
                    <SetTracker
                      key={`${it.id}-${it.sets ?? 1}`}
                      id={it.id}
                      sessionId={s.id}
                      sets={it.sets}
                      reps={it.reps}
                      load={it.load}
                      restSec={it.rest_sec}
                      label={it.exercises?.name ?? it.custom_name ?? "Exercice"}
                      initial={Array.isArray(it.set_logs) ? it.set_logs : []}
                    />
                  </li>
                ))}
              </ol>
            )}

            <LiveForm action={addSessionExercise} className="mt-5 space-y-3 border-t border-night-700 pt-5">
              <input type="hidden" name="session_id" value={s.id} />
              <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-zinc-300">Ajouter un exercice</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <select className="input" name="exercise_id" defaultValue="">
                  <option value="">— Choisir dans le catalogue —</option>
                  {matching.length > 0 && (
                    <optgroup label={sportLabel(s.sport)}>
                      {matching.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                    </optgroup>
                  )}
                  <optgroup label={matching.length ? "Autres" : "Catalogue"}>
                    {others.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </optgroup>
                </select>
                <input className="input" name="custom_name" placeholder="…ou exercice libre" />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input className="input" name="sets" inputMode="numeric" placeholder="Séries" />
                <input className="input" name="reps" placeholder="Reps / distance" />
                <input className="input" name="load" placeholder="Charge prévue (kg, %)" />
                <input className="input" name="rest_sec" inputMode="numeric" placeholder="Récup (s)" />
              </div>
              <input className="input" name="notes" placeholder="Notes (tempo, consignes…)" />
              <button className="btn-primary">Ajouter</button>
            </LiveForm>
          </div>

          <div className="card">
            <h2 className="card-title">Retours sur la séance</h2>
            {comments.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500">{isMine ? "Ton coach pourra te laisser un retour ici, et toi lui répondre." : "Laisse un retour à ton athlète."}</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {comments.map((c) => (
                  <li key={c.id} className={`rounded-xl border p-3 text-sm ${c.author_id === user.id ? "ml-8 border-violet-500/40 bg-violet-500/10" : "mr-8 border-arrow-500/40 bg-arrow-500/10"}`}>
                    <div className="mb-1 flex justify-between text-xs text-zinc-400">
                      <span className="font-semibold text-zinc-200">{nameOf(c.author_id)}</span>
                      <span>{new Date(c.created_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{c.body}</p>
                    {c.author_id === user.id && (
                      <form action={deleteComment} className="mt-1 text-right">
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="session_id" value={s.id} />
                        <button className="text-xs text-zinc-500 hover:text-arrow-400">Supprimer</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <LiveForm action={addComment} className="mt-4 flex gap-2">
              <input type="hidden" name="session_id" value={s.id} />
              <textarea className="input min-h-[44px] flex-1" name="body" placeholder="Écrire un retour…" required />
              <button className="btn-primary self-end">Envoyer</button>
            </LiveForm>
          </div>
        </section>

        <aside className="space-y-6">
          <form action={updateSession} className="card space-y-3">
            <input type="hidden" name="id" value={s.id} />
            <h2 className="card-title">Détails & ressenti</h2>
            <div>
              <label className="label">Titre</label>
              <input className="input" name="title" defaultValue={s.title} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Date</label>
                <input className="input" name="date" type="date" defaultValue={s.date} />
              </div>
              <div>
                <label className="label">Statut</label>
                <select className="input" name="status" defaultValue={s.status}>
                  {SESSION_STATUS.map((st) => <option key={st.slug} value={st.slug}>{st.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Sport</label>
              <select className="input" name="sport" defaultValue={s.sport ?? ""}>
                <option value="">—</option>
                {SPORTS.map((sp) => <option key={sp.slug} value={sp.slug}>{sp.label}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Durée (min)</label>
                <input className="input" name="duration_min" inputMode="numeric" defaultValue={s.duration_min ?? ""} />
              </div>
              <div>
                <label className="label">RPE (1-10)</label>
                <input className="input" name="rpe" type="number" min={1} max={10} defaultValue={s.rpe ?? ""} />
              </div>
            </div>
            <div>
              <label className="label">Retour sur la séance</label>
              <textarea className="input min-h-[110px]" name="notes" defaultValue={s.notes ?? ""} placeholder="Sensations, douleurs, points à travailler…" />
            </div>
            {s.rpe && s.duration_min ? (
              <p className="text-xs text-zinc-400">
                Charge de séance (RPE × durée) : <span className="font-semibold text-arrow-400">{s.rpe * s.duration_min} UA</span>
              </p>
            ) : null}
            <button className="btn-primary w-full">Enregistrer</button>
          </form>

          {isStaff && (myAthletes.length > 0 || myGroups.length > 0) && (
            <form action={sendSessionTo} className="card space-y-3">
              <input type="hidden" name="session_id" value={s.id} />
              <h2 className="card-title">Envoyer cette séance à…</h2>
              <p className="text-xs text-zinc-500">Une copie (avec tous les exercices) arrive dans le calendrier de chaque athlète choisi.</p>
              {myGroups.length > 0 && (
                <div>
                  <p className="label">Groupes entiers</p>
                  <div className="space-y-1">
                    {myGroups.map((g) => (
                      <label key={g.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-night-600 px-2.5 py-1.5 text-sm has-[:checked]:border-arrow-500">
                        <input type="checkbox" name="group_id" value={g.id} className="accent-red-500" /> {g.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {myAthletes.length > 0 && (
                <div>
                  <p className="label">Athlètes</p>
                  <div className="max-h-48 space-y-1 overflow-y-auto">
                    {myAthletes.filter((a) => a.id !== s.user_id).map((a) => (
                      <label key={a.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-night-600 px-2.5 py-1.5 text-sm has-[:checked]:border-arrow-500">
                        <input type="checkbox" name="athlete_id" value={a.id} className="accent-red-500" /> {a.full_name}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <label className="label">Date</label>
                <input className="input" type="date" name="date" defaultValue={s.date >= today() ? s.date : today()} />
              </div>
              <button className="btn-primary w-full">Envoyer</button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}

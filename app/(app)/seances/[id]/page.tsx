import { PrintButton } from "@/components/PrintButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LiveForm } from "@/components/LiveForm";
import { requireUser } from "@/lib/auth";
import { SESSION_STATUS, SPORTS, statusInfo } from "@/lib/constants";
import type { Profile, SessionBlock, SessionComment, SessionExercise, SetLog, TrainingGroup, WorkoutSession } from "@/lib/types";
import { referenceMax, type RefMax } from "@/lib/strength";
import { bestE1rm } from "@/lib/progression";
import { ExerciseBoard } from "./ExerciseBoard";
import { SportBanner, SportTheme } from "@/components/SportTheme";
import { saveAsTemplate } from "../../programmes/actions";
import { addDays, formatDate, today } from "@/lib/utils";
import {
  addComment,
  deleteComment,
  deleteSession,
  sendSessionTo,
  duplicateSession,
  lightenSession,
  updateSession,
} from "../actions";
import { readinessOf } from "@/lib/readiness";

export default async function SeancePage({ params, searchParams }: { params: { id: string }; searchParams: { envoye?: string; modele?: string; allegee?: string } }) {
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

  // Blocs (AMRAP, EMOM…) + 1RM de référence de l'athlète pour chaque exercice
  const { data: bl } = await supabase.from("session_blocks").select("*").eq("session_id", s.id).order("position");
  const blocks = (bl ?? []) as SessionBlock[];
  // Meilleur 1RM estimé AVANT cette séance (pour afficher 🏆 en cas de record)
  const prevBest: Record<string, number | null> = {};
  const allExIds = Array.from(new Set(items.map((i) => i.exercise_id).filter(Boolean))) as string[];
  if (allExIds.length) {
    const { data: ph } = await supabase
      .from("session_exercises")
      .select("exercise_id, set_logs, workout_sessions!inner(user_id)")
      .in("exercise_id", allExIds)
      .neq("session_id", s.id)
      .eq("workout_sessions.user_id", s.user_id);
    for (const it of items) {
      const rows = ((ph ?? []) as { exercise_id: string; set_logs: SetLog[] | null }[]).filter((r) => r.exercise_id === it.exercise_id);
      const vals = rows.map((r) => bestE1rm(r.set_logs)).filter((v): v is number => v != null);
      prevBest[it.id] = vals.length ? Math.max(...vals) : null;
    }
  }
  // VMA de l'athlète (allures de course)
  const { data: vt } = await supabase.from("performance_tests").select("value").eq("user_id", s.user_id).eq("test_type", "vma").order("date", { ascending: false }).limit(1);
  const vma = vt?.[0] ? Number(vt[0].value) : null;
  const needsRef = items.some((i) => i.intensity_type === "pct" || i.intensity_type === "rpe" || i.intensity_type === "rir");
  const refs: Record<string, RefMax | null> = {};
  if (needsRef) {
    const exIds = Array.from(new Set(items.map((i) => i.exercise_id).filter(Boolean))) as string[];
    const [{ data: tests }, { data: hist }] = await Promise.all([
      supabase.from("performance_tests").select("test_type, label, value, date").eq("user_id", s.user_id),
      exIds.length
        ? supabase
            .from("session_exercises")
            .select("exercise_id, set_logs, workout_sessions!inner(user_id, date)")
            .in("exercise_id", exIds)
            .eq("workout_sessions.user_id", s.user_id)
            .gte("workout_sessions.date", addDays(today(), -84))
        : Promise.resolve({ data: [] }),
    ]);
    type H = { exercise_id: string | null; set_logs: SetLog[] | null; workout_sessions: { date: string } | null };
    const history = ((hist ?? []) as unknown as H[]).map((h) => ({ exercise_id: h.exercise_id, set_logs: h.set_logs, date: h.workout_sessions?.date ?? "" }));
    for (const it of items) {
      refs[it.id] = referenceMax(it.exercises?.name ?? it.custom_name, it.exercise_id, (tests ?? []) as { test_type: string; label: string | null; value: number; date: string }[], history);
    }
  }
  const isMine = s.user_id === user.id;
  // Disponibilité du jour (séance prévue aujourd'hui ou demain, pas encore allégée)
  const soon = s.status === "prevue" && s.date >= today() && s.date <= addDays(today(), 1);
  const ready = soon && !(s.notes ?? "").startsWith("[Allégée") ? await readinessOf(supabase, s.user_id, today()) : null;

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
      {searchParams.modele && (
        <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          ✓ Modèle enregistré. Retrouve-le dans <Link href="/programmes" className="underline">Programmes</Link>.
        </p>
      )}
      {searchParams.allegee && (
        <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">✓ Séance allégée : moins de séries et intensité plus basse. Tu peux encore ajuster chaque exercice.</p>
      )}
      {ready && ready.level !== "ok" && (
        <div className={`card ${ready.level === "fort" ? "border-red-500/50" : "border-amber-500/50"}`}>
          <h2 className="card-title">{ready.level === "fort" ? "🛑 Grosse fatigue détectée" : "⚠️ Forme un peu juste aujourd'hui"}</h2>
          <p className="mt-1 text-sm text-zinc-300">Raisons : {ready.reasons.join(" · ")}.</p>
          <p className="mt-1 text-sm text-zinc-400">
            {ready.level === "fort"
              ? "Conseil : alléger fortement (moitié des séries, intensité nettement plus basse), ou remplacer par de la mobilité."
              : "Conseil : alléger d'un tiers (une série de moins et RPE −1)."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <form action={lightenSession}>
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="level" value={ready.level} />
              <input type="hidden" name="reason" value={ready.reasons.join(", ")} />
              <button className="btn-primary">{ready.level === "fort" ? "Alléger de 50 %" : "Alléger de 33 %"}</button>
            </form>
            {ready.level === "fort" && (
              <form action={lightenSession}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="level" value="leger" />
                <input type="hidden" name="reason" value={ready.reasons.join(", ")} />
                <button className="btn-ghost">Seulement −33 %</button>
              </form>
            )}
            <Link href={`/seances/generer?go=1&goal=mobilite&duration=30&date=${s.date}${s.user_id !== user.id ? `&for=${s.user_id}` : ""}`} className="btn-ghost">🧘 Séance mobilité à la place</Link>
          </div>
        </div>
      )}
      {searchParams.envoye && (
        <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {searchParams.envoye === "0" ? "Choisis au moins un athlète ou un groupe." : `Séance envoyée à ${searchParams.envoye} athlète(s).`}
        </p>
      )}

      <SportTheme sport={s.sport} />
      <SportBanner
        sport={s.sport}
        eyebrow={
          <span className="flex items-center gap-2">
            <span className="rounded-full px-2 py-0.5" style={{ background: statusInfo(s.status).color, color: "#0b0614" }}>{statusInfo(s.status).label}</span>
            {formatDate(s.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </span>
        }
        title={s.title}
        subtitle={[
          !isMine ? `Séance de ${nameOf(s.user_id)}` : null,
          programmedBy ? `Programmée par ${nameOf(programmedBy)}` : null,
          s.duration_min ? `${s.duration_min} min` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      >
        <PrintButton label="🖨️ PDF" />
        <form action={duplicateSession} className="flex gap-2">
          <input type="hidden" name="id" value={s.id} />
          <input className="input w-40 border-white/30 bg-black/25" type="date" name="date" defaultValue={today()} />
          <button className="btn bg-black/30 text-white backdrop-blur hover:bg-black/45">Dupliquer</button>
        </form>
        <form action={deleteSession}>
          <input type="hidden" name="id" value={s.id} />
          <ConfirmButton message="Supprimer cette séance ?">Supprimer</ConfirmButton>
        </form>
      </SportBanner>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-6">
          <ExerciseBoard s={s} items={items} blocks={blocks} catalogue={all} refs={refs} prevBest={prevBest} viewerId={user.id} vma={vma} />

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

          <form action={saveAsTemplate} className="card space-y-2">
            <input type="hidden" name="session_id" value={s.id} />
            <h2 className="card-title">Réutiliser cette séance</h2>
            <input className="input" name="title" defaultValue={s.title} placeholder="Nom du modèle" />
            <button className="btn-ghost w-full">💾 Enregistrer comme modèle</button>
            <p className="text-xs text-zinc-500">Pour la reprogrammer en 1 clic ou construire un cycle dans Programmes.</p>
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

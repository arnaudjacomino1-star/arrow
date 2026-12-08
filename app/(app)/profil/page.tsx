import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { requireUser } from "@/lib/auth";
import { ATTENDANCE_STATUS, sportLabel } from "@/lib/constants";
import { Avatar } from "@/components/Avatar";
import { PushToggle } from "@/components/PushToggle";
import { DisplaySettings } from "@/components/DisplaySettings";
import { InstallPrompt } from "@/components/InstallPrompt";
import { AvatarUpload } from "@/components/AvatarUpload";
import { levelLabel, profileCompletion, qaapAlerts } from "@/lib/health";
import { ageFrom } from "@/lib/nutrition";
import { deleteAccount, removeAvatar, uploadAvatar } from "./actions";
import { joinCoach, leaveCoach } from "../athletes/actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { formatDate } from "@/lib/utils";
import type { AthleteHealth, Profile } from "@/lib/types";

const ROLE_LABEL = { athlete: "Athlète", coach: "Coach", admin: "Admin" } as const;

export default async function ProfilPage({ searchParams }: { searchParams: { ok?: string; erreur?: string } }) {
  const { supabase, profile, user, isStaff } = await requireUser();

  const { data: links } = await supabase.from("coach_athletes").select("coach_id").eq("athlete_id", user.id);
  const coachIds = (links ?? []).map((l: { coach_id: string }) => l.coach_id);
  const { data: cp } = coachIds.length ? await supabase.from("profiles").select("id, full_name, email, avatar_url").in("id", coachIds) : { data: [] };
  const coaches = (cp ?? []) as Profile[];
  const { data: hd } = await supabase.from("athlete_health").select("*").eq("user_id", user.id).maybeSingle();
  const health = (hd ?? null) as AthleteHealth | null;
  const completion = profileCompletion(profile as unknown as Record<string, unknown>, health as unknown as Record<string, unknown> | null);
  const alerts = qaapAlerts(health?.qaap);
  const age = ageFrom(profile.birth_date);
  const { data: att } = await supabase
    .from("attendance")
    .select("status, comment, group_sessions(title, date, training_groups(name))")
    .eq("athlete_id", user.id)
    .limit(30);
  const { data: nt } = await supabase.from("coach_notes").select("id, body, created_at, coach_id").eq("athlete_id", user.id).eq("visible_to_athlete", true).order("created_at", { ascending: false }).limit(10);
  const coachNotes = (nt ?? []) as { id: string; body: string; created_at: string; coach_id: string }[];
  type AttRow = { status: string; comment: string | null; group_sessions: { title: string; date: string; training_groups: { name: string } | null } | null };
  const presences = ((att ?? []) as unknown as AttRow[])
    .filter((a) => a.group_sessions)
    .sort((a, b) => (b.group_sessions!.date > a.group_sessions!.date ? 1 : -1))
    .slice(0, 8);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="h1">Mon profil</h1>
        <span className="chip border-arrow-500/50 text-arrow-400">{ROLE_LABEL[profile.role]}</span>
      </div>
      {searchParams.ok && <p className="text-sm text-emerald-400">{searchParams.ok === "1" ? "Profil enregistré." : searchParams.ok}</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="card space-y-5">
        <AvatarUpload url={profile.avatar_url ?? null} name={profile.full_name} upload={uploadAvatar} remove={removeAvatar} />
        <div>
          <p className="text-xl font-semibold">{profile.full_name}</p>
          <p className="text-sm text-zinc-400">
            {[user.email, age != null ? `${age} ans` : null, profile.height_cm ? `${profile.height_cm} cm` : null, profile.city].filter(Boolean).join(" · ")}
          </p>
          <p className="text-sm text-zinc-400">
            {[sportLabel(profile.main_sport), levelLabel(profile.level), profile.sessions_per_week ? `${profile.sessions_per_week} séances/sem` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-zinc-400">Profil complété</span>
            <span className={completion === 100 ? "font-semibold text-emerald-400" : "font-semibold text-arrow-400"}>{completion} %</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-night-700">
            <div className={`h-full rounded-full ${completion === 100 ? "bg-emerald-500" : "bg-gradient-to-r from-violet-600 to-arrow-500"}`} style={{ width: `${completion}%` }} />
          </div>
        </div>
        {profile.goals && (
          <div>
            <p className="label">Objectifs</p>
            <p className="whitespace-pre-wrap text-sm text-zinc-300">{profile.goals}</p>
          </div>
        )}
        {health && (
          <div className="rounded-lg border border-night-600 p-3 text-sm">
            <p className="label">Fiche santé</p>
            {alerts.length > 0 ? (
              <p className="text-amber-300">⚠️ {alerts.length} réponse{alerts.length > 1 ? "s" : ""} « oui » au questionnaire : un avis médical est conseillé avant un effort intense.</p>
            ) : (
              <p className="text-emerald-400">✓ Aucun signal d&apos;alerte au questionnaire.</p>
            )}
            <p className="mt-1 text-xs text-zinc-500">
              {health.share_with_coach ? "Partagée avec tes coachs." : "Non partagée avec tes coachs."} Mise à jour le{" "}
              {new Date(health.updated_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.
            </p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Link href="/videos" className="btn-ghost text-center">🎥 Mes vidéos</Link>
          <Link href="/messages" className="btn-ghost text-center">💬 Messages</Link>
        </div>
        <Link href="/profil/questionnaire" className="btn-primary block w-full text-center">
          {profile.onboarded_at ? "Modifier mon profil complet et ma fiche santé" : "Remplir mon questionnaire (3 min)"}
        </Link>
      </div>

      <div className="card space-y-4">
        <h2 className="card-title">Mes coachs</h2>
        {coaches.length === 0 ? (
          <p className="text-sm text-zinc-500">Tu n&apos;es suivi par aucun coach pour l&apos;instant.</p>
        ) : (
          <ul className="divide-y divide-night-700">
            {coaches.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span className="flex items-center gap-2"><Avatar url={c.avatar_url} name={c.full_name} size={28} /><span><span className="font-semibold">{c.full_name}</span> <span className="text-zinc-500">{c.email}</span></span></span>
                <form action={leaveCoach}>
                  <input type="hidden" name="coach_id" value={c.id} />
                  <ConfirmButton message={`Ne plus être suivi par ${c.full_name} ?`} className="text-xs text-zinc-500 hover:text-arrow-400">Quitter</ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={joinCoach} className="flex gap-2 border-t border-night-700 pt-4">
          <input className="input uppercase tracking-[0.3em]" name="code" maxLength={6} placeholder="CODE" required />
          <button className="btn-primary whitespace-nowrap">Rejoindre un coach</button>
        </form>
        <p className="text-xs text-zinc-500">Ton coach voit tes séances, ton poids, ton sommeil et ta nutrition, et peut te programmer des séances.</p>
        {isStaff && (
          <p className="text-sm text-zinc-300">
            Ton code coach à donner à tes athlètes : <span className="font-display text-xl font-bold tracking-[0.3em] text-arrow-400">{profile.invite_code}</span>
          </p>
        )}
      </div>

      {coachNotes.length > 0 && (
        <div className="card">
          <h2 className="card-title">Notes de mon coach</h2>
          <ul className="mt-3 space-y-2">
            {coachNotes.map((n) => (
              <li key={n.id} className="rounded-lg border border-arrow-500/30 bg-arrow-500/5 p-3 text-sm">
                <p className="mb-1 text-xs text-zinc-500">
                  {coaches.find((c) => c.id === n.coach_id)?.full_name ?? "Coach"} · {new Date(n.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                </p>
                <p className="whitespace-pre-wrap">{n.body}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {presences.length > 0 && (
        <div className="card">
          <h2 className="card-title">Mes présences en groupe</h2>
          <ul className="mt-3 divide-y divide-night-700 text-sm">
            {presences.map((a, i) => {
              const st = ATTENDANCE_STATUS.find((x) => x.slug === a.status);
              return (
                <li key={i} className="py-2">
                  <div className="flex justify-between">
                    <span>
                      <span className="font-semibold">{a.group_sessions!.title}</span>
                      <span className="text-zinc-500"> · {a.group_sessions!.training_groups?.name} · {formatDate(a.group_sessions!.date)}</span>
                    </span>
                    <span style={{ color: st?.color }}>{st?.label}</span>
                  </div>
                  {a.comment && <p className="mt-1 text-zinc-400">💬 {a.comment}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="card space-y-2">
        <h2 className="card-title">🔔 Notifications sur ce téléphone</h2>
        <PushToggle />
      </div>

      <div className="card space-y-3">
        <h2 className="card-title">🎨 Affichage</h2>
        <DisplaySettings />
      </div>

      <details className="card">
        <summary className="cursor-pointer font-display font-semibold uppercase tracking-wide text-violet-400">📱 Installer Arrow sur ton téléphone</summary>
        <div className="mt-3"><InstallPrompt always /></div>
        <div className="mt-3 grid gap-4 text-sm text-zinc-300 sm:grid-cols-2">
          <div>
            <p className="mb-1 font-semibold">iPhone (Safari)</p>
            <ol className="list-decimal space-y-1 pl-5 text-zinc-400">
              <li>Ouvre Arrow dans <b>Safari</b>.</li>
              <li>Touche le bouton <b>Partager</b> (carré avec une flèche).</li>
              <li>Choisis <b>Sur l&apos;écran d&apos;accueil</b>, puis <b>Ajouter</b>.</li>
            </ol>
          </div>
          <div>
            <p className="mb-1 font-semibold">Android (Chrome)</p>
            <ol className="list-decimal space-y-1 pl-5 text-zinc-400">
              <li>Ouvre Arrow dans <b>Chrome</b>.</li>
              <li>Touche le menu <b>⋮</b> en haut à droite.</li>
              <li>Choisis <b>Installer l&apos;application</b> (ou « Ajouter à l&apos;écran d&apos;accueil »).</li>
            </ol>
          </div>
        </div>
        <p className="mt-3 text-xs text-zinc-500">L&apos;appli doit être en ligne (adresse en https) pour s&apos;installer sur un téléphone.</p>
      </details>

      <details className="card">
        <summary className="cursor-pointer font-display font-semibold uppercase tracking-wide text-zinc-300">🔒 Mon compte et mes données</summary>
        <div className="mt-4 space-y-4 text-sm">
          <div className="flex flex-wrap gap-2">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/export" className="btn-ghost">⬇️ Télécharger toutes mes données</a>
            <Link href="/nouveau-mot-de-passe" className="btn-ghost">Changer mon mot de passe</Link>
          </div>
          <p className="text-xs text-zinc-500">
            Tes données (séances, santé, nutrition, sommeil…) ne sont visibles que par toi, tes coachs et l&apos;admin. L&apos;export est un fichier JSON lisible par n&apos;importe quel tableur ou outil.
          </p>
          <form action={deleteAccount} className="space-y-2 rounded-lg border border-arrow-600/40 bg-arrow-600/5 p-3">
            <p className="font-semibold text-arrow-400">Supprimer mon compte</p>
            <p className="text-xs text-zinc-400">Tout est effacé définitivement : profil, séances, records, santé, photos. Impossible à annuler.</p>
            <div className="flex gap-2">
              <input className="input" name="confirm" placeholder="Tape SUPPRIMER" autoComplete="off" />
              <ConfirmButton message="Supprimer définitivement ton compte et toutes tes données ?">Supprimer</ConfirmButton>
            </div>
          </form>
        </div>
      </details>

      <form action={signOut}>
        <button className="btn-ghost w-full">Se déconnecter</button>
      </form>
    </div>
  );
}

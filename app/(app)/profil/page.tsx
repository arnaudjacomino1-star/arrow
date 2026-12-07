import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signOut } from "@/app/(auth)/actions";
import { requireUser } from "@/lib/auth";
import { ATTENDANCE_STATUS, SPORTS } from "@/lib/constants";
import { joinCoach, leaveCoach } from "../athletes/actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { formatDate } from "@/lib/utils";
import type { Profile } from "@/lib/types";
import { num, str } from "@/lib/utils";

async function updateProfile(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: str(formData.get("full_name")),
      sex: str(formData.get("sex")),
      birth_date: str(formData.get("birth_date")),
      height_cm: num(formData.get("height_cm")),
      main_sport: str(formData.get("main_sport")),
    })
    .eq("id", user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
  redirect("/profil?ok=1");
}

const ROLE_LABEL = { athlete: "Athlète", coach: "Coach", admin: "Admin" } as const;

export default async function ProfilPage({ searchParams }: { searchParams: { ok?: string; erreur?: string } }) {
  const { supabase, profile, user, isStaff } = await requireUser();

  const { data: links } = await supabase.from("coach_athletes").select("coach_id").eq("athlete_id", user.id);
  const coachIds = (links ?? []).map((l: { coach_id: string }) => l.coach_id);
  const { data: cp } = coachIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", coachIds) : { data: [] };
  const coaches = (cp ?? []) as Profile[];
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

      <form action={updateProfile} className="card space-y-4">
        <div>
          <label className="label" htmlFor="full_name">Prénom et nom</label>
          <input className="input" id="full_name" name="full_name" defaultValue={profile.full_name ?? ""} />
        </div>
        <div>
          <span className="label">Email</span>
          <p className="text-sm text-zinc-300">{user.email}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="sex">Sexe</label>
            <select className="input" id="sex" name="sex" defaultValue={profile.sex ?? ""}>
              <option value="">—</option>
              <option value="homme">Homme</option>
              <option value="femme">Femme</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="birth_date">Date de naissance</label>
            <input className="input" id="birth_date" name="birth_date" type="date" defaultValue={profile.birth_date ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="height_cm">Taille (cm)</label>
            <input className="input" id="height_cm" name="height_cm" inputMode="decimal" defaultValue={profile.height_cm ?? ""} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="main_sport">Sport principal</label>
          <select className="input" id="main_sport" name="main_sport" defaultValue={profile.main_sport ?? ""}>
            <option value="">—</option>
            {SPORTS.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
          </select>
        </div>
        <p className="text-xs text-zinc-500">Sexe, âge et taille servent au calcul de tes besoins nutritionnels.</p>
        <button className="btn-primary">Enregistrer</button>
      </form>

      <div className="card space-y-4">
        <h2 className="card-title">Mes coachs</h2>
        {coaches.length === 0 ? (
          <p className="text-sm text-zinc-500">Tu n&apos;es suivi par aucun coach pour l&apos;instant.</p>
        ) : (
          <ul className="divide-y divide-night-700">
            {coaches.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span><span className="font-semibold">{c.full_name}</span> <span className="text-zinc-500">{c.email}</span></span>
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

      <details className="card">
        <summary className="cursor-pointer font-display font-semibold uppercase tracking-wide text-violet-400">📱 Installer Arrow sur ton téléphone</summary>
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

      <form action={signOut}>
        <button className="btn-ghost w-full">Se déconnecter</button>
      </form>
    </div>
  );
}

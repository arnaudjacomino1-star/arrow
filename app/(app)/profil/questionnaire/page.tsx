import Link from "next/link";
import { AvatarUpload } from "@/components/AvatarUpload";
import { requireUser } from "@/lib/auth";
import { SPORTS } from "@/lib/constants";
import { HEALTH_FIELDS, LEVELS, QAAP_QUESTIONS } from "@/lib/health";
import type { AthleteHealth } from "@/lib/types";
import { removeAvatar, saveQuestionnaire, uploadAvatar } from "../actions";

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-arrow-600 font-display font-bold">{n}</span>
        <div>
          <h2 className="card-title">{title}</h2>
          {hint && <p className="text-sm text-zinc-400">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export default async function QuestionnairePage() {
  const { supabase, user, profile } = await requireUser();
  const { data } = await supabase.from("athlete_health").select("*").eq("user_id", user.id).maybeSingle();
  const h = (data ?? null) as AthleteHealth | null;
  const first = !profile.onboarded_at;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/profil" className="text-sm text-zinc-400 hover:text-white">← Mon profil</Link>
      <div>
        <h1 className="h1">{first ? "Bienvenue sur Arrow 👋" : "Mon profil complet"}</h1>
        <p className="text-zinc-400">
          {first
            ? "Quelques questions pour que ton coach te connaisse et adapte tes séances. Ça prend 3 minutes, tu pourras tout modifier plus tard."
            : "Mets à jour tes infos dès que quelque chose change (blessure, traitement, objectif…)."}
        </p>
      </div>

      <Step n={1} title="Ta photo" hint="Pour que ton coach te reconnaisse dans ses listes et ses groupes.">
        <AvatarUpload url={profile.avatar_url ?? null} name={profile.full_name} upload={uploadAvatar} remove={removeAvatar} />
      </Step>

      <form action={saveQuestionnaire} className="space-y-6">
        <Step n={2} title="Toi">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="full_name">Prénom et nom</label>
              <input className="input" id="full_name" name="full_name" defaultValue={profile.full_name ?? ""} required />
            </div>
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
            <div>
              <label className="label" htmlFor="phone">Téléphone</label>
              <input className="input" id="phone" name="phone" type="tel" defaultValue={profile.phone ?? ""} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="city">Ville / club</label>
              <input className="input" id="city" name="city" defaultValue={profile.city ?? ""} />
            </div>
          </div>
        </Step>

        <Step n={3} title="Ta pratique sportive">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="main_sport">Sport principal</label>
              <select className="input" id="main_sport" name="main_sport" defaultValue={profile.main_sport ?? ""}>
                <option value="">—</option>
                {SPORTS.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="level">Niveau</label>
              <select className="input" id="level" name="level" defaultValue={profile.level ?? ""}>
                <option value="">—</option>
                {LEVELS.map((l) => <option key={l.slug} value={l.slug}>{l.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="experience_years">Années de pratique</label>
              <input className="input" id="experience_years" name="experience_years" inputMode="decimal" defaultValue={profile.experience_years ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="sessions_per_week">Séances par semaine</label>
              <input className="input" id="sessions_per_week" name="sessions_per_week" inputMode="numeric" defaultValue={profile.sessions_per_week ?? ""} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="other_sports">Autres sports pratiqués</label>
              <input className="input" id="other_sports" name="other_sports" placeholder="Course, natation, foot…" defaultValue={profile.other_sports ?? ""} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="goals">Tes objectifs</label>
              <textarea className="input min-h-[90px]" id="goals" name="goals" placeholder="Passer sous les 1h30 en Hyrox, squat à 140 kg, perdre 5 kg, préparer les championnats…" defaultValue={profile.goals ?? ""} />
            </div>
          </div>
        </Step>

        <Step n={4} title="Aptitude au sport" hint="Réponds honnêtement : c'est pour ta sécurité. Un seul « oui » = demande l'avis d'un médecin avant un effort intense.">
          <ol className="space-y-3">
            {QAAP_QUESTIONS.map((q, i) => {
              const v = h?.qaap?.[q.key];
              return (
                <li key={q.key} className="rounded-lg border border-night-600 p-3">
                  <p className="text-sm"><span className="font-semibold text-zinc-400">{i + 1}.</span> {q.text}</p>
                  <div className="mt-2 flex gap-2">
                    {(["non", "oui"] as const).map((opt) => (
                      <label
                        key={opt}
                        className={`flex cursor-pointer items-center gap-2 rounded-md border px-4 py-1.5 text-sm has-[:checked]:font-semibold ${
                          opt === "oui" ? "border-night-600 has-[:checked]:border-arrow-500 has-[:checked]:bg-arrow-500/15" : "border-night-600 has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-500/15"
                        }`}
                      >
                        <input type="radio" name={`qaap_${q.key}`} value={opt} defaultChecked={v === undefined ? false : v === (opt === "oui")} className="accent-red-500" />
                        {opt === "oui" ? "Oui" : "Non"}
                      </label>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
        </Step>

        <Step n={5} title="Antécédents médicaux" hint="Laisse vide ce qui ne te concerne pas. Ces infos aident ton coach à adapter les exercices.">
          <div className="space-y-4">
            {HEALTH_FIELDS.map((f) => (
              <div key={f.key}>
                <label className="label" htmlFor={f.key}>{f.label}</label>
                <textarea className="input min-h-[64px]" id={f.key} name={f.key} placeholder={f.placeholder} defaultValue={(h?.[f.key] as string | null) ?? ""} />
              </div>
            ))}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="doctor_name">Médecin traitant</label>
                <input className="input" id="doctor_name" name="doctor_name" defaultValue={h?.doctor_name ?? ""} />
              </div>
              <div>
                <label className="label" htmlFor="certificate_date">Date du certificat médical</label>
                <input className="input" id="certificate_date" name="certificate_date" type="date" defaultValue={h?.certificate_date ?? ""} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="other">Autre chose à savoir ?</label>
              <textarea className="input min-h-[64px]" id="other" name="other" placeholder="Fatigue chronique, stress, période d'examens, travail physique…" defaultValue={h?.other ?? ""} />
            </div>
          </div>
        </Step>

        <Step n={6} title="Personne à prévenir en cas d'urgence">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="emergency_name">Nom (et lien)</label>
              <input className="input" id="emergency_name" name="emergency_name" placeholder="Marie Dupont (mère)" defaultValue={profile.emergency_name ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="emergency_phone">Téléphone</label>
              <input className="input" id="emergency_phone" name="emergency_phone" type="tel" defaultValue={profile.emergency_phone ?? ""} />
            </div>
          </div>
        </Step>

        <section className="card space-y-3">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" name="share_with_coach" defaultChecked={h ? h.share_with_coach : true} className="mt-1 h-5 w-5 accent-red-500" />
            <span className="text-sm">
              <span className="font-semibold">Partager ma fiche santé avec mes coachs.</span>
              <span className="block text-zinc-400">
                Seuls toi, les coachs qui te suivent et l&apos;admin peuvent la voir. Tu peux décocher à tout moment.
              </span>
            </span>
          </label>
          <p className="text-xs text-zinc-500">Ces informations ne remplacent pas un avis médical. En cas de doute, consulte un médecin avant de reprendre l&apos;entraînement.</p>
          <button className="btn-primary w-full">Enregistrer mon profil</button>
        </section>
      </form>
    </div>
  );
}

import { FORMATS, TEMPLATES } from "@/lib/court";
import { GENERAL_LEVELS, MUSCLES, SPORTS, TENNIS_ADULT_LEVELS, TENNIS_LEVELS } from "@/lib/constants";
import type { Exercise } from "@/lib/types";

function Area({ name, label, hint, value }: { name: string; label: string; hint?: string; value?: string[] }) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label} <span className="normal-case tracking-normal text-zinc-500">{hint ?? "— une ligne par élément"}</span>
      </label>
      <textarea className="input min-h-[110px]" id={name} name={name} defaultValue={value?.join("\n")} />
    </div>
  );
}

function CheckGrid({ name, items, selected }: { name: string; items: readonly { slug: string; label: string }[]; selected?: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
      {items.map((it) => (
        <label key={it.slug} className="flex cursor-pointer items-center gap-2 rounded-md border border-night-600 bg-night-950/50 px-2.5 py-1.5 text-sm has-[:checked]:border-arrow-500 has-[:checked]:bg-arrow-600/15">
          <input type="checkbox" name={name} value={it.slug} defaultChecked={selected?.includes(it.slug)} className="accent-red-500" />
          {it.label}
        </label>
      ))}
    </div>
  );
}

export function ExerciseForm({ action, exercise }: { action: (fd: FormData) => Promise<void>; exercise?: Exercise }) {
  return (
    <form action={action} className="space-y-6">
      {exercise && <input type="hidden" name="id" value={exercise.id} />}

      <div className="card space-y-4">
        <h2 className="card-title">Informations</h2>
        <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
          <div>
            <label className="label" htmlFor="name">Nom de l&apos;exercice *</label>
            <input className="input" id="name" name="name" required defaultValue={exercise?.name} />
          </div>
          <div>
            <label className="label" htmlFor="level">Niveau</label>
            <select className="input" id="level" name="level" defaultValue={exercise?.level ?? "debutant"}>
              <optgroup label="Général">
                {GENERAL_LEVELS.map((l) => <option key={l.slug} value={l.slug}>{l.label}</option>)}
              </optgroup>
              <optgroup label="Tennis jeunes (Galaxie)">
                {TENNIS_LEVELS.map((l) => <option key={l.slug} value={l.slug}>{l.label}</option>)}
              </optgroup>
              <optgroup label="Tennis adultes">
                {TENNIS_ADULT_LEVELS.map((l) => <option key={l.slug} value={l.slug}>{l.label}</option>)}
              </optgroup>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="description">Description courte</label>
          <textarea className="input min-h-[70px]" id="description" name="description" defaultValue={exercise?.description ?? ""} />
        </div>
        <div>
          <span className="label">Sports concernés</span>
          <CheckGrid name="sports" items={SPORTS} selected={exercise?.sports} />
        </div>
        <div>
          <label className="label" htmlFor="equipment">Matériel <span className="normal-case tracking-normal text-zinc-500">— séparé par des virgules</span></label>
          <input className="input" id="equipment" name="equipment" defaultValue={exercise?.equipment.join(", ")} placeholder="barre, rack, banc" />
        </div>
      </div>

      <div className="card space-y-4">
        <h2 className="card-title">Contenu pédagogique</h2>
        <Area name="instructions" label="Consignes (étapes)" value={exercise?.instructions} />
        <div className="grid gap-4 md:grid-cols-2">
          <Area name="key_points" label="Critères de réalisation" value={exercise?.key_points} />
          <Area name="success_criteria" label="Critères de réussite" value={exercise?.success_criteria} />
          <Area name="simplifications" label="Simplifications" value={exercise?.simplifications} />
          <Area name="progressions" label="Complexifications" value={exercise?.progressions} />
        </div>
        <Area name="common_mistakes" label="Erreurs à ne pas faire" value={exercise?.common_mistakes} />
      </div>

      <div className="card space-y-4">
        <h2 className="card-title">Muscles</h2>
        <div>
          <span className="label text-arrow-400">Principaux</span>
          <CheckGrid name="primary_muscles" items={MUSCLES} selected={exercise?.primary_muscles} />
        </div>
        <div>
          <span className="label text-violet-400">Secondaires</span>
          <CheckGrid name="secondary_muscles" items={MUSCLES} selected={exercise?.secondary_muscles} />
        </div>
      </div>

      <div className="card space-y-4">
        <h2 className="card-title">Médias</h2>
        <div>
          <label className="label" htmlFor="video_url">Lien vidéo (YouTube, Vimeo ou fichier .mp4)</label>
          <input className="input" id="video_url" name="video_url" type="url" defaultValue={exercise?.video_url ?? ""} placeholder="https://www.youtube.com/watch?v=…" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="image_file">Schéma / image (upload)</label>
            <input className="input file:mr-3 file:rounded-md file:border-0 file:bg-violet-600 file:px-3 file:py-1 file:text-white" id="image_file" name="image_file" type="file" accept="image/*" />
          </div>
          <div>
            <label className="label" htmlFor="image_url">…ou lien d&apos;image</label>
            <input className="input" id="image_url" name="image_url" type="url" defaultValue={exercise?.image_url ?? ""} />
          </div>
        </div>
      </div>

      <div className="card space-y-4">
        <h2 className="card-title">Tennis : schéma du terrain</h2>
        <p className="text-xs text-zinc-400">Optionnel. Choisis un schéma type et le format de terrain (Galaxie pour les jeunes).</p>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="court_template">Schéma</label>
            <select className="input" id="court_template" name="court_template" defaultValue={exercise?.court_diagram?.template ?? ""}>
              <option value="">— Aucun —</option>
              {TEMPLATES.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="court_format">Format du terrain</label>
            <select className="input" id="court_format" name="court_format" defaultValue={exercise?.court_diagram?.format ?? ""}>
              <option value="">Selon le niveau</option>
              {Object.values(FORMATS).map((f) => <option key={f.slug} value={f.slug}>{f.label} ({f.age})</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="court_notes">Mise en place (texte libre)</label>
          <input className="input" id="court_notes" name="court_notes" defaultValue={exercise?.court_diagram?.notes ?? ""} placeholder="ex : 3 plots sur la ligne de service, 2 groupes de 4" />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button className="btn-primary px-6">{exercise ? "Enregistrer les modifications" : "Créer l'exercice"}</button>
      </div>
    </form>
  );
}

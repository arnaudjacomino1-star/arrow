import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { DOW } from "@/lib/programs";
import { createProgram } from "../actions";

export default async function NouveauCyclePage({ searchParams }: { searchParams: { erreur?: string } }) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("session_templates").select("id, title").eq("owner_id", user.id).order("title");
  const templates = (data ?? []) as { id: string; title: string }[];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/programmes" className="text-sm text-zinc-400 hover:text-white">← Programmes</Link>
      <div>
        <h1 className="h1">Créer un cycle</h1>
        <p className="text-sm text-zinc-400">
          Choisis tes séances modèles pour chaque jour de la semaine, le nombre de semaines et la progression : Arrow génère tout le cycle.
        </p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      {templates.length === 0 ? (
        <div className="card text-sm text-zinc-300">
          <p>Il te faut d&apos;abord des <b>séances modèles</b> :</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-zinc-400">
            <li>Crée une séance normale dans <Link href="/seances" className="text-arrow-400">Séances</Link> (exercices en % 1RM ou RPE, c&apos;est l&apos;idéal).</li>
            <li>Sur la page de la séance, clique sur « Enregistrer comme modèle ».</li>
            <li>Reviens ici et compose ta semaine type.</li>
          </ol>
          <p className="mt-3">Ou pars d&apos;un <Link href="/programmes" className="text-arrow-400">programme Arrow</Link> et copie-le dans tes cycles.</p>
        </div>
      ) : (
        <form action={createProgram} className="space-y-6">
          <div className="card space-y-3">
            <div>
              <label className="label">Nom du cycle</label>
              <input className="input" name="name" placeholder="Ex : Bloc force — printemps" required />
            </div>
            <div>
              <label className="label">Description (facultatif)</label>
              <textarea className="input min-h-[60px]" name="description" placeholder="Objectif, public, consignes…" />
            </div>
          </div>

          <div className="card space-y-3">
            <h2 className="card-title">Semaine type</h2>
            <p className="text-sm text-zinc-400">Une ligne = une séance. Laisse « — » pour ne rien mettre.</p>
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="grid grid-cols-[8rem_1fr] gap-2">
                <select className="input" name={`slot_${i}_dow`} defaultValue={i}>
                  {DOW.map((d, j) => <option key={j} value={j}>{d}</option>)}
                </select>
                <select className="input" name={`slot_${i}_template`} defaultValue="">
                  <option value="">—</option>
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </div>
            ))}
          </div>

          <div className="card space-y-3">
            <h2 className="card-title">Durée & progression</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="text-xs text-zinc-400">Semaines<input className="input mt-1" name="weeks" type="number" min={1} max={16} defaultValue={4} /></label>
              <label className="text-xs text-zinc-400">+ % 1RM / sem<input className="input mt-1" name="pct_step" inputMode="decimal" defaultValue={2.5} /></label>
              <label className="text-xs text-zinc-400">+ RPE / sem<input className="input mt-1" name="rpe_step" inputMode="decimal" defaultValue={0.5} /></label>
              <label className="text-xs text-zinc-400">+ kg / sem<input className="input mt-1" name="kg_step" inputMode="decimal" defaultValue={2.5} /></label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="deload" defaultChecked className="h-4 w-4 accent-red-500" />
              Dernière semaine en <b>décharge</b> (−15 % ou −2 RPE, moins de séries)
            </label>
            <p className="text-xs text-zinc-500">Ex : un exercice à 75 % passe à 77,5 %, 80 %, puis décharge à 60 % en semaine 4.</p>
          </div>

          <button className="btn-primary w-full py-3">Générer le cycle</button>
        </form>
      )}
    </div>
  );
}

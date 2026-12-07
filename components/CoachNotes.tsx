import { addCoachNote, deleteCoachNote } from "@/app/(app)/athletes/actions";
import type { CoachNote } from "@/lib/types";

/** Bloc « Notes du coach » pour la fiche d'un athlète (athleteId) ou d'un élève sans compte (rosterId). */
export function CoachNotes({
  notes,
  athleteId,
  rosterId,
  back,
}: {
  notes: CoachNote[];
  athleteId?: string;
  rosterId?: string;
  back: string;
}) {
  return (
    <div className="card space-y-3">
      <h2 className="card-title">Notes du coach</h2>
      <form action={addCoachNote} className="space-y-2">
        {athleteId && <input type="hidden" name="athlete_id" value={athleteId} />}
        {rosterId && <input type="hidden" name="roster_id" value={rosterId} />}
        <textarea
          className="input min-h-[80px]"
          name="body"
          required
          placeholder="Ex : douleur au poignet droit, objectif passer orange en juin, travailler le replacement…"
        />
        <div className="flex items-center justify-between gap-2">
          {athleteId ? (
            <label className="flex items-center gap-2 text-xs text-zinc-400">
              <input type="checkbox" name="visible" className="accent-red-500" /> Visible par l&apos;athlète
            </label>
          ) : (
            <span className="text-xs text-zinc-500">Note privée</span>
          )}
          <button className="btn-primary">Ajouter</button>
        </div>
      </form>
      {notes.length === 0 ? (
        <p className="text-sm text-zinc-500">Aucune note pour l&apos;instant.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-lg border border-night-600 bg-night-950/50 p-3 text-sm">
              <div className="mb-1 flex items-center justify-between text-xs text-zinc-500">
                <span>
                  {new Date(n.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
                  {athleteId && (n.visible_to_athlete ? " · 👁 visible par l'athlète" : " · 🔒 privée")}
                </span>
                <form action={deleteCoachNote}>
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="back" value={back} />
                  <button className="hover:text-arrow-400">Supprimer</button>
                </form>
              </div>
              <p className="whitespace-pre-wrap text-zinc-200">{n.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import { addInjury, deleteInjury, updateInjury } from "@/app/(app)/forme/actions";
import { BodyMap } from "@/components/BodyMap";
import { INJURY_KINDS, INJURY_STATUS, INJURY_ZONES, RETURN_STEPS, statusOf, zoneInfo } from "@/lib/load";
import { formatDate, today } from "@/lib/utils";

export type Injury = {
  id: string;
  user_id: string;
  zone: string;
  side: string | null;
  kind: string | null;
  severity: number | null;
  status: string;
  date_start: string;
  expected_return: string | null;
  date_end: string | null;
  notes: string | null;
};

const SEV = ["", "Légère", "Moyenne", "Sévère"];

export function InjuryPanel({ injuries, userId, back }: { injuries: Injury[]; userId: string; back: string }) {
  const active = injuries.filter((i) => i.status !== "guerie");
  const zones = active.map((i) => zoneInfo(i.zone)?.map).filter(Boolean) as string[];
  return (
    <div className="card space-y-4">
      <h2 className="card-title">Blessures & reprise</h2>
      {active.length > 0 && <BodyMap primary={zones} />}
      {injuries.length === 0 && <p className="text-sm text-zinc-500">Aucune blessure enregistrée. 🙌</p>}
      <ul className="space-y-3">
        {injuries.map((i) => {
          const st = statusOf(i.status);
          const days = Math.round((Date.parse(i.date_end ?? today()) - Date.parse(i.date_start)) / 86400000);
          return (
            <li key={i.id} className="rounded-lg border border-night-600 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {zoneInfo(i.zone)?.label ?? i.zone}
                  {i.side ? ` (${i.side})` : ""} · <span className="text-zinc-400">{i.kind ?? "—"}</span>
                  {i.severity ? <span className="text-zinc-500"> · {SEV[i.severity]}</span> : null}
                </p>
                <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: `${st.color}26`, color: st.color }}>{st.label}</span>
              </div>
              <p className="text-xs text-zinc-500">
                Depuis le {formatDate(i.date_start, { day: "numeric", month: "short", year: "numeric" })} ({days} j)
                {i.expected_return && i.status !== "guerie" ? ` · retour prévu le ${formatDate(i.expected_return)}` : ""}
              </p>
              {i.notes && <p className="mt-1 whitespace-pre-wrap text-zinc-300">{i.notes}</p>}
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-white">Mettre à jour</summary>
                <form action={updateInjury} className="mt-2 space-y-2">
                  <input type="hidden" name="id" value={i.id} />
                  <input type="hidden" name="back" value={back} />
                  <div className="grid grid-cols-2 gap-2">
                    <select className="input" name="status" defaultValue={i.status}>
                      {INJURY_STATUS.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
                    </select>
                    <input className="input" type="date" name="expected_return" defaultValue={i.expected_return ?? ""} title="Retour prévu" />
                  </div>
                  <textarea className="input min-h-[60px]" name="notes" defaultValue={i.notes ?? ""} placeholder="Avancée de la reprise, consignes du kiné…" />
                  <div className="flex gap-2">
                    <button className="btn-primary">Enregistrer</button>
                  </div>
                </form>
                <form action={deleteInjury} className="mt-1">
                  <input type="hidden" name="id" value={i.id} />
                  <input type="hidden" name="back" value={back} />
                  <button className="text-xs text-zinc-500 hover:text-arrow-400">Supprimer</button>
                </form>
              </details>
            </li>
          );
        })}
      </ul>

      <details className="rounded-lg border border-night-600 p-3">
        <summary className="cursor-pointer text-sm font-semibold">+ Signaler une blessure</summary>
        <form action={addInjury} className="mt-3 space-y-2">
          <input type="hidden" name="user_id" value={userId} />
          <input type="hidden" name="back" value={back} />
          <div className="grid grid-cols-2 gap-2">
            <select className="input" name="zone" required defaultValue="">
              <option value="" disabled>Zone…</option>
              {INJURY_ZONES.map((z) => <option key={z.slug} value={z.slug}>{z.label}</option>)}
            </select>
            <select className="input" name="side" defaultValue="">
              <option value="">Côté…</option>
              <option value="gauche">Gauche</option>
              <option value="droite">Droite</option>
              <option value="les deux">Les deux</option>
            </select>
            <select className="input" name="kind" defaultValue="">
              <option value="">Type…</option>
              {INJURY_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <select className="input" name="severity" defaultValue="">
              <option value="">Gravité…</option>
              <option value="1">Légère</option>
              <option value="2">Moyenne</option>
              <option value="3">Sévère</option>
            </select>
            <label className="text-xs text-zinc-400">Début<input className="input mt-1" type="date" name="date_start" defaultValue={today()} /></label>
            <label className="text-xs text-zinc-400">Retour prévu<input className="input mt-1" type="date" name="expected_return" /></label>
          </div>
          <textarea className="input min-h-[60px]" name="notes" placeholder="Circonstances, diagnostic, kiné…" />
          <button className="btn-primary w-full">Enregistrer</button>
        </form>
      </details>

      <details className="text-xs text-zinc-400">
        <summary className="cursor-pointer font-semibold">Étapes de reprise conseillées</summary>
        <ol className="mt-2 list-decimal space-y-0.5 pl-5">
          {RETURN_STEPS.map((s) => <li key={s}>{s}</li>)}
        </ol>
        <p className="mt-1">On passe à l&apos;étape suivante seulement sans douleur. Suis toujours l&apos;avis du médecin / kiné.</p>
      </details>
    </div>
  );
}

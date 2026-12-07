import { disconnectProvider, syncNow } from "@/app/(app)/sante/actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PROVIDERS, type ProviderId } from "@/lib/connectors";

export interface ConnectionRow {
  provider: ProviderId;
  last_sync_at: string | null;
  last_error: string | null;
}

export function Connections({ rows, configured }: { rows: ConnectionRow[]; configured: Record<ProviderId, boolean> }) {
  return (
    <div className="card space-y-3">
      <h2 className="card-title">Connexions directes</h2>
      <p className="text-xs text-zinc-500">Une fois connecté, le service se met à jour tout seul quand tu ouvres l&apos;appli.</p>
      <ul className="space-y-2">
        {PROVIDERS.map((p) => {
          const c = rows.find((r) => r.provider === p.id);
          return (
            <li key={p.id} className="rounded-lg border border-night-600 bg-night-950/50 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {p.name} {c && <span className="ml-1 text-xs font-normal text-emerald-400">● connecté</span>}
                  </p>
                  <p className="text-xs text-zinc-500">{p.description}</p>
                </div>
                {!c && configured[p.id] && (
                  <a href={`/api/connect/${p.id}`} className="btn-primary px-3 py-1.5 text-xs">Connecter</a>
                )}
                {!c && !configured[p.id] && <span className="chip text-[11px]">À activer</span>}
              </div>
              {c && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className={c.last_error ? "text-arrow-400" : "text-zinc-500"}>
                    {c.last_error
                      ? `⚠️ ${c.last_error.slice(0, 120)}`
                      : c.last_sync_at
                        ? `Synchro : ${new Date(c.last_sync_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
                        : "Jamais synchronisé"}
                  </span>
                  <span className="flex gap-2">
                    <form action={syncNow}>
                      <input type="hidden" name="provider" value={p.id} />
                      <button className="btn-ghost px-2.5 py-1 text-xs">Synchroniser</button>
                    </form>
                    <form action={disconnectProvider}>
                      <input type="hidden" name="provider" value={p.id} />
                      <ConfirmButton message={`Déconnecter ${p.name} ? Les données déjà importées restent dans Arrow.`} className="btn-ghost px-2.5 py-1 text-xs">
                        Déconnecter
                      </ConfirmButton>
                    </form>
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {PROVIDERS.some((p) => !configured[p.id]) && (
        <p className="text-xs text-zinc-500">
          « À activer » : l&apos;administrateur doit d&apos;abord créer une appli développeur gratuite chez ce service et ajouter ses clés. La marche à suivre est dans le README, section « Connexions directes ».
        </p>
      )}
    </div>
  );
}

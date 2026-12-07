"use client";

import { useState } from "react";
import { createPushToken } from "@/app/(app)/sante/actions";

export function ShortcutSetup({ pushUrl, hasToken, lastUsed }: { pushUrl: string; hasToken: boolean; lastUsed: string | null }) {
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isLocal = pushUrl.includes("localhost");

  async function create() {
    if (hasToken && !window.confirm("Créer un nouveau jeton ? L'ancien raccourci ne marchera plus tant que tu n'y auras pas collé le nouveau.")) return;
    setBusy(true);
    try {
      setToken(await createPushToken());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-3">
      <h2 className="card-title">Raccourci iPhone (Apple Santé automatique)</h2>
      <p className="text-sm text-zinc-300">
        L&apos;app <b>Raccourcis</b> de l&apos;iPhone envoie chaque soir tes pas, ta FC au repos, ta VFC et ton poids à Arrow, sans que tu touches à rien.
      </p>
      {isLocal && (
        <p className="rounded-lg border border-violet-500/40 bg-violet-500/10 p-2 text-xs text-violet-200">
          L&apos;appli doit d&apos;abord être en ligne : ton iPhone ne peut pas joindre « localhost ».
        </p>
      )}
      <p className="text-xs text-zinc-500">
        {hasToken ? `Jeton actif${lastUsed ? ` · dernier envoi : ${new Date(lastUsed).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : " · aucun envoi reçu pour l'instant"}` : "Aucun jeton créé."}
      </p>
      <button className="btn-primary" onClick={create} disabled={busy}>
        {busy ? "Création…" : hasToken ? "Créer un nouveau jeton" : "1. Créer mon jeton"}
      </button>

      {token && (
        <div className="space-y-2 rounded-lg border border-arrow-500/50 bg-night-950/70 p-3 text-sm">
          <p className="font-semibold text-arrow-400">Copie ces deux infos maintenant (le jeton ne sera plus affiché) :</p>
          <p className="text-xs text-zinc-400">Adresse :</p>
          <code className="block select-all break-all rounded bg-black/40 p-2 text-xs">{pushUrl}</code>
          <p className="text-xs text-zinc-400">En-tête Authorization :</p>
          <code className="block select-all break-all rounded bg-black/40 p-2 text-xs">Bearer {token}</code>
        </div>
      )}

      <details>
        <summary className="cursor-pointer text-sm font-semibold text-violet-400">2. Créer le raccourci (5 min, pas à pas)</summary>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-zinc-300">
          <li>Ouvre l&apos;app <b>Raccourcis</b>, touche <b>+</b> et nomme-le « Arrow Santé ».</li>
          <li>
            Ajoute l&apos;action <b>Rechercher des échantillons de santé</b> : Type = <b>Nombre de pas</b>, Date de début = <b>Aujourd&apos;hui</b>. Puis ajoute <b>Calculer des statistiques</b> → <b>Somme</b>.
          </li>
          <li>
            Ajoute encore <b>Rechercher des échantillons de santé</b> avec Type = <b>Fréquence cardiaque au repos</b>, Trier par <b>Date de début</b> (le plus récent d&apos;abord), Limite = <b>1</b>. Fais pareil pour <b>Variabilité de la fréquence cardiaque</b> et pour <b>Poids</b>.
          </li>
          <li>
            Ajoute <b>Obtenir le contenu de l&apos;URL</b> : colle l&apos;adresse ci-dessus. Touche la flèche, puis Méthode = <b>POST</b>.
            <br />
            En-têtes : ajoute <b>Authorization</b> = <b>Bearer + ton jeton</b>.
            <br />
            Corps de la requête = <b>JSON</b>, avec ces champs (choisis chaque valeur avec « Variable magique ») :
            <ul className="mt-1 list-disc pl-5 text-zinc-400">
              <li><code>steps</code> → la Somme des pas</li>
              <li><code>resting_hr</code> → la FC au repos</li>
              <li><code>hrv</code> → la VFC</li>
              <li><code>weight_kg</code> → le poids</li>
            </ul>
          </li>
          <li>Touche ▶ pour tester. La page doit répondre <code>&quot;ok&quot;: true</code>.</li>
          <li>
            Onglet <b>Automatisation</b> → <b>+</b> → <b>Heure de la journée</b> (ex : 21:30, tous les jours) → <b>Exécuter immédiatement</b> → choisis « Arrow Santé ».
          </li>
        </ol>
        <p className="mt-2 text-xs text-zinc-500">
          Bonus : tu peux aussi envoyer <code>glucose_avg</code> (glycémie, en mg/dL ou mmol/L), <code>active_kcal</code> ou <code>sleep_h</code> (heures de sommeil).
        </p>
      </details>
    </div>
  );
}

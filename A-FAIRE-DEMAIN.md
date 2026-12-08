# ☀️ À faire demain matin — Arrow Athletics

Tout le code de la nuit est déjà dans ton dossier. Suis les étapes dans l'ordre, en cochant au fur et à mesure.

---

## ✅ Étape 1 — Supabase : lancer 3 fichiers SQL (3 min)

Pour chaque fichier : ouvre-le dans VS Code → **cmd + A** → **cmd + C** → Supabase → **SQL Editor** → **New query** → **cmd + V** → **Run**.

1. [ ] `supabase/migrations/0014_push.sql` (notifications sur le téléphone)
2. [ ] `push-setup.local.sql` (à la **racine** du dossier, pas dans migrations). C'est un fichier **privé** qui contient ton code secret. Il ne part jamais sur GitHub.
3. [ ] `supabase/migrations/0015_rappels.sql` (rappel automatique chaque matin à 7 h 30)

> Si Supabase dit `extension "pg_net" is not available` ou `pg_cron` : va dans **Database → Extensions**, cherche l'extension (**pg_net** ou **pg_cron**), active-la, puis relance le fichier.

---

## ✅ Étape 2 — Vercel : ajouter 3 clés (3 min)

1. Ouvre le fichier **`.env.push.local`** (à la racine du dossier, dans VS Code).
2. Vercel → ton projet → **Settings** → **Environment Variables**.
3. Ajoute les 3 lignes (nom à gauche, valeur à droite, sans espace) :
   - [ ] `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - [ ] `VAPID_PRIVATE_KEY`
   - [ ] `PUSH_SECRET`
4. **Save**.

⚠️ Ces valeurs sont **privées** : ne les envoie à personne et ne les mets dans aucune capture.

---

## ✅ Étape 3 — Mettre en ligne (1 min)

VS Code → **Source Control** → message `Nuit : push + programmes + guide` → **Commit** → **Sync Changes**.

Vercel se met à jour tout seul (~2 min). Si c'est **Error** (rouge) → capture des Build Logs.

---

## ✅ Étape 4 — Activer les notifications sur ton iPhone

1. iPhone → **Safari** → `arrow-athletcis.vercel.app` → connecte-toi.
2. Bouton **Partager** (carré + flèche) → **Sur l'écran d'accueil** → **Ajouter**.
3. Ouvre Arrow **depuis l'icône** (c'est obligatoire sur iPhone pour les notifications).
4. **Profil** → **🔔 Activer les notifications sur ce téléphone** → **Autoriser**.

**Test** : depuis le Mac (compte coach), envoie un message à un athlète, ou l'inverse. Le téléphone doit sonner 🔔.

---

## 🧪 Étape 5 — Tester avec 2 comptes

Pour tester les fonctions coach ↔ athlète, il faut **2 comptes** : toi en coach et un athlète (Loris, ou un 2ᵉ email à toi).

- [ ] L'athlète va dans **Profil**, tape ton **code coach** et clique sur « Rejoindre un coach ».
- [ ] **Programmes** → lance « 5/3/1 » pour l'athlète → il reçoit une notification.
- [ ] L'athlète remplit **Forme du matin** avec une douleur → tu reçois une alerte.
- [ ] L'athlète envoie une **vidéo** depuis une séance → tu la commentes.
- [ ] **Sports → WODs → Fran** : chacun note un score → regardez le classement.
- [ ] **Messages** : discussion coach ↔ athlète.

---

## ⌚ Étape 6 (quand tu veux) — Brancher les montres / capteurs

Principe : pour chaque marque, tu crées une « appli développeur » gratuite sur leur site. Ils te donnent un **Client ID** et un **Client Secret**, que tu colles dans Vercel. Ensuite, chaque athlète clique sur « Connecter » dans l'onglet **Santé**.

Adresse de retour à donner à chaque marque (remplace `<marque>` par `withings`, `oura`, `polar` ou `dexcom`) :
```
https://arrow-athletcis.vercel.app/api/connect/<marque>/callback
```

| Marque | Où créer l'appli | Variables à mettre dans Vercel |
|---|---|---|
| Withings | developer.withings.com → *Create an application* (Public API integration) | `WITHINGS_CLIENT_ID`, `WITHINGS_CLIENT_SECRET` |
| Oura | cloud.ouraring.com/oauth/applications | `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET` |
| Polar | admin.polaraccesslink.com | `POLAR_CLIENT_ID`, `POLAR_CLIENT_SECRET` |
| Dexcom (G7) | developer.dexcom.com → *My Apps* | `DEXCOM_CLIENT_ID`, `DEXCOM_CLIENT_SECRET`, `DEXCOM_REGION` = `eu` |

Ajoute aussi une fois : `APP_URL` = `https://arrow-athletcis.vercel.app`

Après avoir ajouté des variables dans Vercel : **Deployments** → **⋯** sur la 1ʳᵉ ligne → **Redeploy**.

- **Apple Watch / Garmin / Strava** : pas de connexion directe. Passe par **Santé → Importer Apple Santé**, ou par le **raccourci iPhone** (onglet Santé → « Créer mon jeton »).
- **Dexcom G7 sans appli développeur** : Dexcom → Connexions → Santé d'Apple → Glycémie, puis import Apple Santé.

---

## 🆕 Ce qui a été ajouté cette nuit

- **Rappels du matin (7 h 30)** : « 💪 Séance du jour » et « ☀️ Comment tu te sens ce matin ? ».
- **Notifications push** : le téléphone sonne pour une séance programmée, un message, le retour d'un coach, une vidéo commentée, ou (pour le coach) un athlète en forme basse ou avec une douleur.
- **8 nouveaux programmes clés en main** (16 au total) : Remise en forme, Haut / Bas 8 sem., Calisthénie, Haltérophilie, Hyrox débutant, Prépa sports co, Mobilité 15 min, Tennis Galaxie jeunes.

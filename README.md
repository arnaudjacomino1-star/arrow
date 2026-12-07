# ARROW ATHLETICS

Application d'entraînement sportif : musculation, CrossFit, Hyrox, prépa physique, course à pied, cardio, street workout / calisthénie, mobilité, force (SBD), haltérophilie, PPG, PPS et tennis.

**Technos** : Next.js 14 (React) · Supabase (base de données, comptes, stockage) · Tailwind CSS · hébergement Vercel.

---

## Ce que contient la Phase I

| Onglet | Contenu |
|---|---|
| **Compte** | Inscription, connexion et 3 rôles : athlète, coach et admin. Un admin change les rôles depuis l'onglet Admin. |
| **Catalogue** | Exercices par sport, avec des filtres sur le côté (sport, niveau, niveaux Galaxie Tennis, muscle, recherche). Chaque fiche contient les consignes, les critères de réalisation et de réussite, les simplifications et complexifications, les erreurs à éviter, une vidéo, un schéma et la carte des muscles travaillés. Les coachs et admins peuvent ajouter, modifier ou supprimer des exercices. |
| **Séances** | Calendrier mensuel et historique. Une séance contient des exercices du catalogue ou libres (séries, reps, charge, récup), des cases à cocher, le RPE et un retour sur la séance. Tu peux dupliquer une séance. |
| **Nutrition** | Calcul des calories et des macros selon l'objectif (perte, maintien ou prise), la morphologie, le type de sport, l'âge, la taille et le poids. Journal par repas, base de 35 aliments, aliments perso, saisie rapide et historique sur 7 jours. |
| **Corps** | Poids, % de masse grasse, % de muscle et % d'eau, mensurations, IMC et courbes. |
| **Sommeil** | Heures de coucher et de lever (ou durée), qualité, réveils, moyenne sur 7 jours et courbe. |
| **Tableau de bord** | Résumé de la semaine et prochaines séances. |

Phase II (suivi des athlètes, programmation pour les autres, fiches de présence) et Phase III (applis santé, etc.) : la base est déjà prête. Par exemple, chaque séance a un champ `created_by` pour le coach.

---

## Connexions directes (Withings, Oura, Polar, Dexcom) + raccourci iPhone

D'abord, lance `supabase/migrations/0005_connexions.sql` dans Supabase (**SQL Editor**, puis **Run**).

⚠️ Ces services exigent une adresse en **https**. Fais donc ces étapes **après la mise en ligne sur Vercel**. Dans la suite, on note l'adresse de ton site `https://TON-SITE.vercel.app`.

Pour chaque service, la démarche est la même :
1. Crée une « appli développeur » gratuite sur le site du service.
2. Donne-lui l'adresse de retour : `https://TON-SITE.vercel.app/api/connect/NOM/callback`, où NOM vaut `withings`, `oura`, `polar` ou `dexcom`.
3. Copie le **Client ID** et le **Client Secret** dans Vercel : Settings, puis Environment Variables.
4. Ajoute aussi `APP_URL` = `https://TON-SITE.vercel.app`, puis relance le déploiement (onglet Deployments, puis Redeploy).

| Service | Où créer l'appli | Variables à ajouter | À savoir |
|---|---|---|---|
| **Withings** | developer.withings.com → Dashboard → choisir **Public API** | `WITHINGS_CLIENT_ID`, `WITHINGS_CLIENT_SECRET` | Gratuit, 10 utilisateurs avant vérification par Withings |
| **Oura** | cloud.ouraring.com/oauth/applications | `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET` | Gratuit |
| **Polar** | admin.polaraccesslink.com | `POLAR_CLIENT_ID`, `POLAR_CLIENT_SECRET` | Gratuit (il faut un compte Polar Flow) |
| **Dexcom** | developer.dexcom.com → créer une appli, puis demander l'accès **Limited** (jusqu'à 5 utilisateurs) | `DEXCOM_CLIENT_ID`, `DEXCOM_CLIENT_SECRET`, `DEXCOM_REGION=eu` | Pour tester sans capteur : `DEXCOM_REGION=sandbox` |

Ensuite, chaque utilisateur va dans **Santé**, puis **Connexions directes**, et clique sur **Connecter**. Les données se mettent à jour toutes seules à l'ouverture de l'appli (au plus une fois toutes les 6 h), ou à la demande avec « Synchroniser ».

**Raccourci iPhone** (pour Apple Santé : Watch, Strava, Garmin, G7…) : dans **Santé**, clique sur « Créer mon jeton » et suis le pas à pas affiché. Il ne demande aucune clé.

## Phase III : santé, records, aliments, appli mobile (à installer une fois)

1. Dans le terminal de VS Code : `npm install`. Ça ajoute deux outils : la lecture des fichiers zip et le scan de codes-barres.
2. Dans Supabase, ouvre **SQL Editor**, puis **New query**, colle `supabase/migrations/0004_phase3.sql` et clique sur **Run**.

Ce que ça ajoute :
- un onglet **Santé** : import de l'export **Apple Santé** (pas, FC au repos, VFC, énergie active, VO2max, **glycémie** du Dexcom G7, sommeil, poids et séances). Strava, Garmin, Withings, Oura et Polar arrivent aussi par là, s'ils partagent leurs données avec Apple Santé ;
- un onglet **Records** : 1RM, VMA, Cooper, chronos (5 km, Hyrox, WODs), sauts, sprints, avec courbes, calculateur de 1RM et allures de course ;
- dans **Nutrition**, une recherche dans **Open Food Facts** (des millions de produits) et le **scan de code-barres** ;
- l'**installation sur le téléphone** (voir Profil → Installer Arrow), une fois l'appli en ligne.

## Phase II : suivi des athlètes (à installer une fois)

Dans Supabase, ouvre **SQL Editor**, puis **New query**, colle `supabase/migrations/0002_phase2.sql` et clique sur **Run**. Recommence avec `supabase/migrations/0003_eleves_notes.sql`.

Ce que ça ajoute, pour les **coachs et admins** :
- un onglet **Athlètes** : ta liste d'athlètes avec leurs séances, leur charge, leur poids et leur sommeil, plus une fiche détaillée par athlète ;
- trois façons de relier un athlète : le coach tape l'email de l'athlète, l'athlète entre le **code coach** (dans Profil), ou l'admin fait le lien (onglet Admin) ;
- **programmer** une séance pour un athlète, ou **envoyer** une séance existante à plusieurs athlètes ou à un groupe entier ;
- des **groupes** avec des séances collectives et une **fiche de présence** (présent, retard, excusé, absent), avec un retour individuel pour chaque athlète ;
- des **retours** sous chaque séance : le coach et l'athlète peuvent échanger des commentaires ;
- des **élèves sans compte** (pratique pour les jeunes) : on les ajoute dans un groupe avec leur nom et leur couleur Galaxie, et on fait l'appel tout de suite. S'ils créent un compte plus tard, « Relier au compte » transfère leur historique ;
- des **notes du coach** sur chaque fiche, privées ou visibles par l'athlète.

Le coach voit tout ce que ses athlètes enregistrent : séances, poids, sommeil et nutrition. Il ne voit rien des autres utilisateurs.

## Tu avais déjà la v0 « ARROW » ? (ton cas)

Ce dossier remplace l'ancienne ossature v0, archivée dans `Téléchargements/arrow-v0-ancien`. Tu gardes le **même projet Supabase** et le **même dépôt GitHub** :

1. `.env.local` et `.git` ont déjà été repris depuis l'ancien dossier, donc rien à refaire de ce côté.
2. Dans Supabase, ouvre **SQL Editor**, colle `supabase/migrations/0001_init.sql` et clique sur **Run**. Ce fichier met l'ancienne base à niveau sans rien perdre :
   - le rôle « sportif » devient « athlète » ;
   - prénom et nom sont regroupés ;
   - les tables structures, groupes et liens coach↔sportif sont conservées pour la phase II.
3. Lance ensuite `supabase/seed.sql`, puis la commande de l'étape 3 plus bas pour te passer admin.
4. Dans le terminal de VS Code : `npm install` puis `npm run dev`.
5. Pour mettre à jour GitHub : `git add .`, puis `git commit -m "Arrow Athletics phase I"`, puis `git push`.

Le reste de ce guide sert pour une installation de zéro.

## Installation pas à pas

### 0. Les outils (une seule fois)

1. Installe **Node.js** en version LTS : https://nodejs.org
2. Installe **VS Code** : https://code.visualstudio.com
3. Installe **Git** : https://git-scm.com
4. Crée un compte sur **GitHub**, **Supabase** (https://supabase.com) et **Vercel** (https://vercel.com). Tu peux te connecter à Vercel avec ton compte GitHub.

### 1. Créer la base Supabase

1. Sur Supabase, clique sur **New project**. Donne-lui le nom `arrow-athletics` et choisis la région **Europe (Paris ou Frankfurt)**.
2. Dans le projet, ouvre **SQL Editor → New query**, colle tout le contenu de `supabase/migrations/0001_init.sql`, puis clique sur **Run**.
3. Ouvre une nouvelle requête, colle `supabase/seed.sql`, puis clique sur **Run**. Ça ajoute 269 exercices et 35 aliments.
4. Va dans **Project Settings → API** et copie :
   - `Project URL`
   - la clé `anon` `public`

> Pour tester plus vite, tu peux couper la confirmation par email dans **Authentication → Providers → Email → Confirm email**. Pense à la réactiver avant de mettre l'appli en ligne pour de vrai.

### 2. Lancer le projet sur ton ordinateur

1. Dézippe le dossier, puis ouvre-le dans VS Code (**File → Open Folder**).
2. Ouvre le terminal (**Terminal → New Terminal**).
3. Copie le fichier d'exemple des variables d'environnement :
   ```bash
   cp .env.local.example .env.local
   ```
   Sous Windows, avec PowerShell : `copy .env.local.example .env.local`
4. Ouvre `.env.local` et colle l'URL et la clé copiées à l'étape 1.
5. Installe les dépendances puis lance l'appli :
   ```bash
   npm install
   npm run dev
   ```
6. Ouvre http://localhost:3000 et crée ton compte.

### 3. Te passer admin

Dans Supabase, ouvre **SQL Editor** et lance :

```sql
update public.profiles set role = 'admin' where email = 'ton-email@exemple.fr';
```

Recharge la page : l'onglet **Admin** apparaît et le bouton **+ Ajouter un exercice** est visible dans le catalogue. Ensuite, tu donneras le rôle coach aux autres depuis l'onglet Admin.

### 4. Mettre le code sur GitHub

1. Sur GitHub, clique sur **New repository** et nomme-le `arrow-athletics`. Laisse-le **privé** et vide.
2. Dans le terminal de VS Code :
   ```bash
   git init
   git add .
   git commit -m "Arrow Athletics - phase I"
   git branch -M main
   git remote add origin https://github.com/TON-PSEUDO/arrow-athletics.git
   git push -u origin main
   ```

Le fichier `.env.local` n'est **pas** envoyé sur GitHub, et c'est voulu : le `.gitignore` le protège.

### 5. Mettre en ligne avec Vercel

1. Sur Vercel, clique sur **Add New → Project** et importe le dépôt `arrow-athletics`.
2. Dans **Environment Variables**, ajoute `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` avec les mêmes valeurs que dans `.env.local`.
3. Clique sur **Deploy**. Tu obtiens une adresse en `https://arrow-athletics-xxx.vercel.app`.
4. Dans Supabase, ouvre **Authentication → URL Configuration**. Mets cette adresse dans **Site URL** et ajoute `https://ton-adresse.vercel.app/auth/callback` dans **Redirect URLs**.

Ensuite, à chaque `git push`, Vercel remet le site à jour tout seul.

---

## Structure du projet

```
app/
  (auth)/            connexion, inscription
  (app)/             pages connectées (avec les onglets du haut)
    tableau-de-bord/
    catalogue/       liste + filtres, fiche, ajout/modif (coach/admin)
    seances/         calendrier, détail d'une séance
    nutrition/
    corps/
    sommeil/
    profil/
    admin/           gestion des rôles
components/          BodyMap (schéma musculaire), LineChart, formulaires…
lib/
  constants.ts       sports, niveaux, muscles, etc. → À MODIFIER pour en ajouter
  nutrition.ts       calcul des besoins et des macros
supabase/
  migrations/        schéma de la base + sécurité (RLS)
  seed.sql           exercices et aliments de départ
```

## Personnaliser

- **Couleurs** : `tailwind.config.ts`. Le violet nuit est dans `night` et `violet`, le rouge dans `arrow`.
- **Ajouter un sport, un niveau ou un muscle** : `lib/constants.ts`.
- **Formule nutrition** : `lib/nutrition.ts` (Mifflin-St Jeor, ajustée selon l'objectif et la morphologie).

## Sécurité

Toutes les tables sont protégées par les règles RLS de Supabase :

- chacun ne voit que **ses** séances, mesures, repas et nuits ;
- le catalogue est lisible par tous les utilisateurs connectés, mais seuls les coachs et admins peuvent le modifier ;
- un utilisateur ne peut pas se donner lui-même le rôle coach ou admin.

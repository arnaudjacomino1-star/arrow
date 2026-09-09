# ARROW — v0 (ossature)

Squelette du projet : authentification + rôles (admin/coach/sportif) +
dashboard protégé, avec Next.js + Supabase, prêt à connecter à GitHub et Vercel.

## Ce qui est déjà fait dans ce squelette
- Page d'accueil, connexion, inscription (avec choix du rôle coach/sportif)
- Dashboard protégé (redirige vers /login si non connecté)
- Middleware qui protège automatiquement les routes `/dashboard/*`
- Schéma SQL : profils, rôles, structures, groupes, relations
  sportif↔coachs / sportif↔groupes / sportif↔sports (fichier `supabase/01_schema_comptes_roles.sql`)
- Un trigger SQL qui crée automatiquement un profil à chaque inscription

## 1. Installer les dépendances

Ouvre ce dossier dans VS Code, puis dans le terminal :

```bash
npm install
```

## 2. Créer le projet Supabase

1. Va sur https://supabase.com, crée un compte puis "New project".
2. Une fois le projet prêt, va dans **SQL Editor** → **New query**.
3. Colle tout le contenu du fichier `supabase/01_schema_comptes_roles.sql`, puis **Run**.
4. Va dans **Project Settings > API**. Récupère :
   - `Project URL`
   - `anon public` key

## 3. Configurer les variables d'environnement

```bash
cp .env.local.example .env.local
```

Ouvre `.env.local` et remplis avec les valeurs récupérées à l'étape 2 :

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=ta_cle_anon_publique
```

⚠️ Ne jamais commit ce fichier `.env.local` sur GitHub (il est déjà ignoré par `.gitignore`).

## 4. Lancer en local

```bash
npm run dev
```

Ouvre http://localhost:3000 — tu dois pouvoir créer un compte, te connecter,
et arriver sur le dashboard.

## 5. Pousser sur GitHub

```bash
git init
git add .
git commit -m "Ossature ARROW : auth + roles + dashboard"
git branch -M main
git remote add origin https://github.com/TON-PSEUDO/arrow.git
git push -u origin main
```

## 6. Déployer sur Vercel

1. Va sur https://vercel.com, connecte-toi avec ton compte GitHub.
2. "Add New Project" → sélectionne le repo `arrow`.
3. Dans les paramètres du projet, ajoute les mêmes variables d'environnement
   que dans `.env.local` (`NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. Clique **Deploy**. À chaque `git push`, Vercel redéploiera automatiquement.

## Comment vérifier que ton premier compte a bien un rôle "admin"

Par défaut, l'inscription publique ne propose que "coach" ou "sportif".
Pour créer ton compte admin (toi) :

1. Inscris-toi normalement (rôle sportif ou coach, peu importe).
2. Dans Supabase → **Table Editor** → table `profiles`, trouve ta ligne
   et change manuellement la colonne `role` en `admin`.

## Prochaine étape

Une fois que cette base fonctionne (compte + connexion + dashboard), on
enchaîne sur le module suivant : la **bibliothèque d'exercices**
(disciplines → catégories → sous-catégories → exercices), avec l'interface
d'administration pour les gérer.

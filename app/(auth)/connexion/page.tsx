import Link from "next/link";
import { signIn } from "../actions";

export default function ConnexionPage({ searchParams }: { searchParams: { erreur?: string; info?: string } }) {
  return (
    <>
      <h1 className="h1 mb-6 text-center text-2xl md:text-3xl">Connexion</h1>
      {searchParams.info === "verifie-email" && (
        <p className="mb-4 rounded-lg border border-violet-500/40 bg-violet-500/10 p-3 text-sm text-violet-200">
          Compte créé ! Clique sur le lien reçu par email pour l&apos;activer, puis connecte-toi.
        </p>
      )}
      {searchParams.info === "compte-supprime" && (
        <p className="mb-4 rounded-lg border border-violet-500/40 bg-violet-500/10 p-3 text-sm text-violet-200">Ton compte et tes données ont été supprimés.</p>
      )}
      {searchParams.erreur && (
        <p className="mb-4 rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>
      )}
      <form action={signIn} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Mot de passe</label>
          <input className="input" id="password" name="password" type="password" required autoComplete="current-password" />
        </div>
        <div className="-mt-2 text-right">
          <Link href="/mot-de-passe-oublie" className="text-xs text-zinc-400 hover:text-arrow-400">Mot de passe oublié ?</Link>
        </div>
        <button className="btn-primary w-full py-2.5">Se connecter</button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-400">
        Pas encore de compte ? <Link href="/inscription" className="text-arrow-400 hover:underline">Inscription</Link>
      </p>
    </>
  );
}

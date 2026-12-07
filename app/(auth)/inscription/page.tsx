import Link from "next/link";
import { signUp } from "../actions";

export default function InscriptionPage({ searchParams }: { searchParams: { erreur?: string } }) {
  return (
    <>
      <h1 className="h1 mb-6 text-center text-2xl md:text-3xl">Créer un compte</h1>
      {searchParams.erreur && (
        <p className="mb-4 rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>
      )}
      <form action={signUp} className="space-y-4">
        <div>
          <label className="label" htmlFor="full_name">Prénom et nom</label>
          <input className="input" id="full_name" name="full_name" required autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Mot de passe (8 caractères min.)</label>
          <input className="input" id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
        </div>
        <button className="btn-primary w-full py-2.5">Créer mon compte</button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-400">
        Déjà inscrit ? <Link href="/connexion" className="text-arrow-400 hover:underline">Connexion</Link>
      </p>
    </>
  );
}

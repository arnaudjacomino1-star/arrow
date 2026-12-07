import Link from "next/link";
import { requestPasswordReset } from "../actions";

export default function MotDePasseOubliePage({ searchParams }: { searchParams: { envoye?: string } }) {
  return (
    <>
      <h1 className="h1 mb-2 text-center text-2xl">Mot de passe oublié</h1>
      {searchParams.envoye ? (
        <p className="rounded-lg border border-violet-500/40 bg-violet-500/10 p-3 text-sm text-violet-200">
          Si un compte existe avec cet email, tu vas recevoir un lien pour choisir un nouveau mot de passe. Pense à regarder dans les spams.
        </p>
      ) : (
        <form action={requestPasswordReset} className="space-y-4">
          <p className="text-center text-sm text-zinc-400">Entre ton email : on t&apos;envoie un lien pour en choisir un nouveau.</p>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input className="input" id="email" name="email" type="email" required autoComplete="email" />
          </div>
          <button className="btn-primary w-full py-2.5">Envoyer le lien</button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/connexion" className="text-arrow-400 hover:underline">← Retour à la connexion</Link>
      </p>
    </>
  );
}

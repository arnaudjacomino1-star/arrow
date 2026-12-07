import { updatePassword } from "../actions";

export default function NouveauMotDePassePage({ searchParams }: { searchParams: { erreur?: string } }) {
  return (
    <>
      <h1 className="h1 mb-6 text-center text-2xl">Nouveau mot de passe</h1>
      {searchParams.erreur && (
        <p className="mb-4 rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>
      )}
      <form action={updatePassword} className="space-y-4">
        <div>
          <label className="label" htmlFor="password">Nouveau mot de passe (8 caractères min.)</label>
          <input className="input" id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
        </div>
        <div>
          <label className="label" htmlFor="confirm">Confirme-le</label>
          <input className="input" id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" />
        </div>
        <button className="btn-primary w-full py-2.5">Enregistrer</button>
      </form>
    </>
  );
}

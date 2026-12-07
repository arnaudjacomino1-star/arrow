"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-lg text-center">
      <h2 className="card-title text-arrow-400">Oups, une erreur</h2>
      <p className="mt-2 text-sm text-zinc-300">{error.message || "Quelque chose s'est mal passé."}</p>
      <button onClick={reset} className="btn-ghost mt-4">Réessayer</button>
    </div>
  );
}

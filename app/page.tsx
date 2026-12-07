import Link from "next/link";
import { FullLogo, Logo } from "@/components/Logo";

const FEATURES = [
  { t: "Catalogue d'exercices", d: "Par sport et par niveau, avec consignes, critères de réussite, erreurs à éviter, schémas et vidéos." },
  { t: "Séances & calendrier", d: "Programme tes séances, coche ce qui est fait et garde tout l'historique." },
  { t: "Nutrition", d: "Calcul des macros selon ton objectif, ta morphologie et ton sport, avec journal alimentaire." },
  { t: "Corps & sommeil", d: "Poids, mensurations, composition corporelle et qualité de sommeil en un coup d'œil." },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8">
      <header className="flex items-center justify-between">
        <Logo />
        <div className="flex gap-2">
          <Link href="/connexion" className="btn-ghost">Connexion</Link>
          <Link href="/inscription" className="btn-primary">Créer un compte</Link>
        </div>
      </header>

      <section className="flex flex-1 flex-col justify-center py-16">
        <div className="grid items-center gap-10 md:grid-cols-[1.3fr_1fr]">
        <div>
        <p className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.3em] text-arrow-400">
          Musculation · CrossFit · Hyrox · Course · Calisthénie · Haltéro · Tennis
        </p>
        <h1 className="max-w-3xl font-display text-5xl font-extrabold uppercase leading-[0.95] tracking-tight md:text-7xl">
          Plus loin, <span className="bg-gradient-to-r from-violet-400 to-arrow-500 bg-clip-text text-transparent">en mieux</span>.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-zinc-300">
          Une seule application pour tes séances, ton catalogue d&apos;exercices, ta nutrition et ta récupération.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/inscription" className="btn-primary px-6 py-3 text-base">Commencer</Link>
          <Link href="/connexion" className="btn-ghost px-6 py-3 text-base">J&apos;ai déjà un compte</Link>
        </div>
        </div>
        <FullLogo className="mx-auto w-72 md:w-full md:max-w-md" />
        </div>

        <div className="mt-16 grid gap-4 md:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.t} className="card">
              <h3 className="card-title">{f.t}</h3>
              <p className="mt-2 text-sm text-zinc-400">{f.d}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

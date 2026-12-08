import Link from "next/link";
import { DecorLayer } from "@/components/Backdrop";
import { Icon } from "@/components/Icon";
import { FullLogo, Logo } from "@/components/Logo";
import { SPORTS } from "@/lib/constants";
import { SPORT_THEMES, themeFor } from "@/lib/theme";

const FEATURES = [
  { href: "/seances", t: "Séances & chrono", d: "Prévu vs fait série par série, RPE, minuteur de récup, AMRAP / EMOM / Tabata avec chrono plein écran." },
  { href: "/programmes", t: "Programmes", d: "16 programmes clés en main (5/3/1, Hyrox, calisthénie, tennis…) et tes propres cycles avec progression." },
  { href: "/catalogue", t: "+300 exercices", d: "Consignes, critères de réussite, erreurs à éviter, niveaux — dont tous les formats Galaxie en tennis." },
  { href: "/records", t: "1RM & records", d: "Calculateur 1RM, grille RPE, courbes de progression et 🏆 à chaque record battu." },
  { href: "/forme", t: "Forme & charge", d: "Questionnaire du matin, ACWR anti-blessure, suivi des blessures et de la reprise." },
  { href: "/nutrition", t: "Nutrition", d: "Macros selon ton objectif et ton sport, scan de code-barres, repas favoris." },
  { href: "/sante", t: "Apple Watch & Dexcom", d: "Pas, cœur, VFC, sommeil et glycémie remontent tout seuls depuis Apple Santé." },
  { href: "/athletes", t: "Pour les coachs", d: "Fiche de chaque athlète, groupes, présences, messages, vidéos commentées, notifications." },
];

export default function Home() {
  return (
    <>
      <style>{`:root{--a:124 58 237;--b:220 38 38;}`}</style>
      <DecorLayer motif="rings" />
      <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <header className="flex items-center justify-between">
          <Logo />
          <div className="flex gap-2">
            <Link href="/connexion" className="btn-ghost">Connexion</Link>
            <Link href="/inscription" className="btn-primary hidden sm:inline-flex">Créer un compte</Link>
          </div>
        </header>

        <section className="grid items-center gap-10 py-14 md:grid-cols-[1.3fr_1fr] md:py-20">
          <div>
            <p className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.3em] text-arrow-400">Coachs · athlètes · clubs</p>
            <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.92] tracking-tight md:text-7xl">
              Plus loin,{" "}
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-arrow-500 bg-clip-text text-transparent">en mieux</span>.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-zinc-300">
              Programmation, suivi des athlètes, nutrition, récupération et données de santé : une seule appli, pensée par un coach, pour tous les sports.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/inscription" className="btn-primary px-7 py-3 text-base">Commencer gratuitement</Link>
              <Link href="/connexion" className="btn-ghost px-7 py-3 text-base">J&apos;ai déjà un compte</Link>
            </div>
          </div>
          <div className="relative">
            <div className="absolute inset-0 -z-10 rounded-full bg-gradient-to-br from-violet-600/40 to-arrow-600/40 blur-3xl" />
            <FullLogo className="mx-auto w-64 drop-shadow-2xl md:w-full md:max-w-md" />
          </div>
        </section>

        {/* Bandeau des sports qui défile */}
        <section className="relative -mx-5 overflow-hidden py-2 [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
          <div className="arrow-marquee flex w-max gap-3">
            {[...SPORTS, ...SPORTS].map((sp, i) => {
              const t = SPORT_THEMES[sp.slug];
              return (
                <span key={`${sp.slug}-${i}`} className="flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white shadow-lg" style={{ background: `linear-gradient(120deg, ${t?.a ?? "#7c3aed"}, ${t?.b ?? "#dc2626"})` }}>
                  <Icon name={t?.icon ?? "dumbbell"} size={16} /> {sp.label}
                </span>
              );
            })}
          </div>
        </section>

        <section className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const th = themeFor(f.href);
            return (
              <div key={f.t} className="card group overflow-hidden" style={{ borderColor: `${th.a}40` }}>
                <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-25 blur-2xl transition group-hover:opacity-50" style={{ background: th.a }} />
                <span className="relative mb-3 flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${th.a}, ${th.b})` }}>
                  <Icon name={th.icon} size={20} />
                </span>
                <h3 className="relative font-display text-lg font-bold uppercase tracking-wide">{f.t}</h3>
                <p className="relative mt-1 text-sm text-zinc-400">{f.d}</p>
              </div>
            );
          })}
        </section>

        <section className="mt-14 grid gap-4 md:grid-cols-2">
          <div className="card">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.25em] text-violet-400">Tu es athlète</p>
            <ul className="mt-3 space-y-2 text-zinc-300">
              <li>✓ Tes séances prêtes, avec les charges calculées pour toi</li>
              <li>✓ Le chrono, la récup et tes records au même endroit</li>
              <li>✓ Ta forme, ton sommeil et ta nutrition suivis sans effort</li>
            </ul>
          </div>
          <div className="card">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.25em] text-arrow-400">Tu es coach</p>
            <ul className="mt-3 space-y-2 text-zinc-300">
              <li>✓ Programme un cycle pour un groupe entier en 1 clic</li>
              <li>✓ Vois qui est fatigué, blessé ou en surcharge avant la séance</li>
              <li>✓ Messages, vidéos commentées et appel des présences</li>
            </ul>
          </div>
        </section>

        <section className="mt-14 rounded-3xl bg-gradient-to-r from-violet-700 to-arrow-600 p-8 text-center shadow-2xl">
          <h2 className="font-display text-3xl font-extrabold uppercase md:text-4xl">Prêt à aller plus loin ?</h2>
          <p className="mt-2 text-white/85">Crée ton compte en 30 secondes, installe l&apos;appli sur ton téléphone.</p>
          <Link href="/inscription" className="btn mt-5 bg-white px-7 py-3 text-base text-night-950 hover:bg-zinc-100">Créer mon compte</Link>
        </section>
      </main>
    </>
  );
}

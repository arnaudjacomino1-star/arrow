import Link from "next/link";
import { DecorLayer } from "@/components/Backdrop";
import { Icon } from "@/components/Icon";
import { FullLogo } from "@/components/Logo";
import type { IconName } from "@/lib/theme";

const FEATURES: { icon: IconName; color: string; title: string; text: string }[] = [
  { icon: "calendar", color: "#ef4444", title: "Tes séances, prêtes à l'emploi", text: "Planifie, génère une séance en 1 clic, note tes charges et ton RPE série par série, minuteur de repos inclus." },
  { icon: "book", color: "#7c3aed", title: "900+ exercices expliqués", text: "Muscu, CrossFit, Hyrox, tennis (Galaxie), prépa physique pour 15 sports collectifs et individuels… consignes, erreurs, schémas." },
  { icon: "trophy", color: "#f59e0b", title: "Records et progression", text: "1RM estimé, toile de compétences, objectifs qui se valident tout seuls, badges et séries." },
  { icon: "heart", color: "#22c55e", title: "Forme, sommeil, nutrition", text: "Forme du matin, charge d'entraînement (ACWR), séance allégée quand tu es fatigué." },
  { icon: "users", color: "#38bdf8", title: "Ton coach dans la poche", text: "Il programme tes séances, suit tes données, t'écrit et adapte ton plan." },
  { icon: "flame", color: "#f97316", title: "Tes potes et leurs PR", text: "Suis qui tu veux et vois passer leurs records : « Léa vient de faire 100 kg au squat 🔥 »." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`:root{--a:124 58 237;--b:220 38 38;}`}</style>
      <DecorLayer motif="rings" />
      <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.15fr_1fr]">
        {/* Présentation */}
        <section className="order-2 lg:order-1">
          <Link href="/" className="mb-6 hidden lg:block">
            <FullLogo className="w-56 drop-shadow-2xl" />
          </Link>
          <h2 className="font-display text-3xl font-bold uppercase leading-tight tracking-wide text-white md:text-5xl">
            Entraîne-toi. Mesure.
            <span className="block bg-gradient-to-r from-violet-400 via-arrow-500 to-orange-400 bg-clip-text text-transparent">Progresse ensemble.</span>
          </h2>
          <p className="mt-3 max-w-xl text-zinc-300">
            Arrow Athletics réunit tout ton entraînement au même endroit : séances, exercices, records, forme et ton coach, quel que soit ton sport.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3 backdrop-blur">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${f.color}26`, color: f.color }}>
                  <Icon name={f.icon} size={20} />
                </span>
                <span>
                  <span className="block font-semibold text-white">{f.title}</span>
                  <span className="text-xs leading-snug text-zinc-400">{f.text}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-6 text-sm">
            {[
              ["28", "sports"],
              ["900+", "exercices"],
              ["📴", "marche aussi hors ligne"],
            ].map(([n, l]) => (
              <span key={l}>
                <span className="block font-display text-3xl font-bold text-white">{n}</span>
                <span className="text-zinc-400">{l}</span>
              </span>
            ))}
          </div>
        </section>

        {/* Formulaire */}
        <div className="order-1 w-full max-w-md justify-self-center lg:order-2">
          <Link href="/" className="mb-6 flex justify-center lg:hidden">
            <FullLogo className="w-52 drop-shadow-2xl" />
          </Link>
          <div className="card p-8 shadow-2xl">{children}</div>
          <p className="mt-6 text-center text-xs text-zinc-500">Arrow Athletics · Plus loin, en mieux</p>
        </div>
      </main>
    </>
  );
}

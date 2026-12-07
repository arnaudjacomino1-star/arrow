import Link from "next/link";

const CARDS = [
  { href: "/sports/wods", emoji: "🔥", title: "WODs CrossFit", text: "Fran, Grace, Murph, Cindy… Programme-les en 1 clic, note ton score, compare-toi dans le classement." },
  { href: "/sports/hyrox", emoji: "🏃", title: "Hyrox", text: "Simulations et courses : temps par station, comparaison à ton objectif, points faibles." },
  { href: "/sports/tennis", emoji: "🎾", title: "Tennis", text: "Matchs, tournois, classement FFT, stats par surface et contre mieux classés." },
  { href: "/sports/course", emoji: "⏱️", title: "Course", text: "Tes allures d'entraînement calculées depuis ta VMA, et les temps de passage du fractionné." },
  { href: "/club", emoji: "🏟️", title: "Mon club", text: "Plusieurs coachs, un seul espace : membres, code d'invitation, suivi en 1 clic." },
];

export default function SportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Sports</h1>
        <p className="text-sm text-zinc-400">Les outils spécifiques à chaque discipline.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((c) => (
          <Link key={c.href} href={c.href} className="card group transition hover:-translate-y-0.5 hover:border-arrow-500/60">
            <p className="text-3xl">{c.emoji}</p>
            <h2 className="mt-2 font-display text-2xl font-bold uppercase group-hover:text-arrow-400">{c.title}</h2>
            <p className="mt-1 text-sm text-zinc-400">{c.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

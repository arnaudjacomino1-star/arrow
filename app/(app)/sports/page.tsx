import Link from "next/link";
import { Icon } from "@/components/Icon";
import { themeFor } from "@/lib/theme";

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
        {CARDS.map((c) => {
          const th = themeFor(c.href);
          return (
            <Link key={c.href} href={c.href} className="group relative overflow-hidden rounded-3xl p-5 shadow-xl transition hover:-translate-y-1 hover:shadow-2xl" style={{ background: `linear-gradient(135deg, ${th.a}, ${th.b})` }}>
              <span className="absolute -bottom-6 -right-6 text-white/20 transition duration-300 group-hover:scale-110 group-hover:text-white/30"><Icon name={th.icon} size={130} strokeWidth={1.3} /></span>
              <p className="relative text-3xl">{c.emoji}</p>
              <h2 className="relative mt-2 font-display text-2xl font-bold uppercase text-white drop-shadow">{c.title}</h2>
              <p className="relative mt-1 max-w-[85%] text-sm font-medium text-white/85">{c.text}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

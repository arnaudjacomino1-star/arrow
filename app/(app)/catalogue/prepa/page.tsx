import Link from "next/link";
import { Icon } from "@/components/Icon";
import { requireUser } from "@/lib/auth";
import { PREP_FOCUS, SPORTS, levelInfo, sportLabel } from "@/lib/constants";
import { SPORT_THEMES } from "@/lib/theme";

type Ex = { id: string; name: string; sports: string[]; level: string; description: string | null; prep_focus: string | null };

// Sports qui ont leur propre rubrique de prépa (les « disciplines », pas les méthodes comme PPG ou mobilité)
const HIDDEN = new Set(["prepa-physique", "pps", "ppg", "mobilite", "cardio", "musculation", "force-sbd", "halterophilie", "street-workout"]);

export default async function PrepaParSportPage({ searchParams }: { searchParams: { sport?: string } }) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("exercises").select("id, name, sports, level, description, prep_focus").not("prep_focus", "is", null).order("name");
  if (error) {
    return <div className="card text-sm text-zinc-300">Cette page sera disponible après avoir lancé le fichier <code>0025_prepa_sports.sql</code> dans Supabase.</div>;
  }
  const all = (data ?? []) as Ex[];
  const sports = SPORTS.filter((s) => !HIDDEN.has(s.slug)).map((s) => ({ ...s, n: all.filter((e) => e.sports.includes(s.slug)).length }));
  const sport = searchParams.sport && sports.some((s) => s.slug === searchParams.sport) ? searchParams.sport : null;

  if (!sport) {
    return (
      <div className="space-y-6">
        <Link href="/catalogue" className="text-sm text-zinc-400 hover:text-white">← Catalogue</Link>
        <div>
          <h1 className="h1">Prépa physique par sport</h1>
          <p className="text-sm text-zinc-400">Choisis ton sport : force, explosivité, vitesse, endurance, prévention des blessures et travail spécifique, adaptés à ta discipline.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {sports.map((s) => {
            const t = SPORT_THEMES[s.slug] ?? { a: "#7c3aed", b: "#dc2626", icon: "activity" as const };
            return (
              <Link
                key={s.slug}
                href={`/catalogue/prepa?sport=${s.slug}`}
                className="group relative h-28 overflow-hidden rounded-2xl p-4 shadow-lg transition hover:-translate-y-0.5 hover:shadow-2xl"
                style={{ background: `linear-gradient(135deg, ${t.a}, ${t.b})` }}
              >
                <span className="absolute -bottom-3 -right-3 text-white/20 transition group-hover:scale-110"><Icon name={t.icon} size={80} strokeWidth={1.4} /></span>
                <span className="relative block font-display text-xl font-bold uppercase leading-tight text-white drop-shadow">{s.label}</span>
                <span className="relative text-xs font-semibold text-white/85">{s.n} exercice{s.n > 1 ? "s" : ""} de prépa</span>
              </Link>
            );
          })}
        </div>
        <p className="text-xs text-zinc-500">Tous les exercices de musculation, PPG et mobilité du catalogue restent utilisables pour chaque sport.</p>
      </div>
    );
  }

  const list = all.filter((e) => e.sports.includes(sport));
  const t = SPORT_THEMES[sport] ?? { a: "#7c3aed", b: "#dc2626", icon: "activity" as const };
  return (
    <div className="space-y-6">
      <Link href="/catalogue/prepa" className="text-sm text-zinc-400 hover:text-white">← Tous les sports</Link>
      <div className="relative overflow-hidden rounded-3xl p-6 shadow-2xl" style={{ background: `linear-gradient(120deg, ${t.a}, ${t.b})` }}>
        <span className="absolute -right-6 -top-6 text-white/15"><Icon name={t.icon} size={180} strokeWidth={1.2} /></span>
        <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-white/80">Prépa physique</p>
        <h1 className="relative font-display text-4xl font-bold uppercase text-white drop-shadow md:text-5xl">{sportLabel(sport)}</h1>
        <p className="relative mt-1 text-sm font-medium text-white/85">{list.length} exercices classés par qualité</p>
        <div className="relative mt-3 flex flex-wrap gap-2">
          <Link href={`/catalogue?sport=${sport}`} className="rounded-full bg-black/25 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur hover:bg-black/35">Tous les exercices {sportLabel(sport)}</Link>
          <Link href={`/seances/generer?go=1&goal=puissance&focus=full&duration=45`} className="rounded-full bg-black/25 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur hover:bg-black/35">⚡ Générer une séance</Link>
        </div>
      </div>

      {PREP_FOCUS.map((f) => {
        const items = list.filter((e) => e.prep_focus === f.slug);
        if (!items.length) return null;
        return (
          <section key={f.slug}>
            <h2 className="mb-3 font-display text-lg font-bold uppercase tracking-wide" style={{ color: f.color }}>{f.icon} {f.label} <span className="text-sm font-normal text-zinc-500">({items.length})</span></h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((e) => (
                <Link key={e.id} href={`/catalogue/${e.id}`} className="card block transition hover:border-arrow-500" style={{ borderLeft: `3px solid ${f.color}` }}>
                  <p className="font-semibold text-white">{e.name}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">{levelInfo(e.level).label}</p>
                  {e.description && <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{e.description}</p>}
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

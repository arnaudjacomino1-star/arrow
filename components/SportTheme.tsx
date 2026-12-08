import { Icon } from "@/components/Icon";
import { sportLabel } from "@/lib/constants";
import { rgbOf, SPORT_THEMES } from "@/lib/theme";

/** Passe toute la page aux couleurs d'un sport (cartes, titres, décor). */
export function SportTheme({ sport }: { sport: string | null | undefined }) {
  const t = sport ? SPORT_THEMES[sport] : null;
  if (!t) return null;
  return <style>{`:root{--a:${rgbOf(t.a)};--b:${rgbOf(t.b)};}`}</style>;
}

/** Grande bannière en tête de page, au dégradé du sport. */
export function SportBanner({
  sport,
  eyebrow,
  title,
  subtitle,
  children,
}: {
  sport: string | null | undefined;
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const t = (sport && SPORT_THEMES[sport]) || { a: "#7c3aed", b: "#dc2626", icon: "dumbbell" as const };
  return (
    <div className="relative overflow-hidden rounded-3xl p-5 shadow-2xl md:p-7" style={{ background: `linear-gradient(120deg, ${t.a}, ${t.b})` }}>
      <div className="absolute -right-8 -top-8 text-white/15">
        <Icon name={t.icon} size={200} strokeWidth={1.1} />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <div className="text-xs font-bold uppercase tracking-wider text-white/85">{eyebrow}</div>}
          <h1 className="mt-1 font-display text-3xl font-bold uppercase leading-tight tracking-wide text-white drop-shadow md:text-5xl">{title}</h1>
          {subtitle && <div className="mt-1 text-sm font-medium text-white/85">{subtitle}</div>}
          {sport && <span className="mt-2 inline-block rounded-full bg-black/25 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur">{sportLabel(sport)}</span>}
        </div>
        {children && <div className="relative flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}

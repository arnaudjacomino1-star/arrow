import Link from "next/link";
import { Icon } from "@/components/Icon";
import { SPORT_THEMES } from "@/lib/theme";
import { requireUser } from "@/lib/auth";
import { EQUIPMENT_GROUPS, GENERAL_LEVELS, MUSCLES, SPORTS, equipmentGroups, TENNIS_ADULT_LEVELS, TENNIS_LEVELS, levelInfo, sportLabel } from "@/lib/constants";
import { withParams } from "@/lib/utils";
import type { Exercise } from "@/lib/types";

type SP = { sport?: string; niveau?: string; muscle?: string; q?: string; materiel?: string };

function FilterGroup({
  title,
  items,
  param,
  current,
}: {
  title: string;
  items: { slug: string; label: string; color?: string }[];
  param: keyof SP;
  current: SP;
}) {
  return (
    <div>
      <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">{title}</h3>
      <ul className="space-y-0.5">
        <li>
          <Link
            href={withParams("/catalogue", current, { [param]: undefined })}
            className={`block rounded-md px-2.5 py-1.5 text-sm ${!current[param] ? "bg-arrow-600/20 text-white" : "text-zinc-400 hover:bg-night-800 hover:text-white"}`}
          >
            Tous
          </Link>
        </li>
        {items.map((it) => {
          const active = current[param] === it.slug;
          return (
            <li key={it.slug}>
              <Link
                href={withParams("/catalogue", current, { [param]: active ? undefined : it.slug })}
                className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm ${
                  active ? "bg-arrow-600/20 font-semibold text-white" : "text-zinc-400 hover:bg-night-800 hover:text-white"
                }`}
              >
                {it.color && <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20" style={{ background: it.color }} />}
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default async function CataloguePage({ searchParams }: { searchParams: SP }) {
  const { supabase, isStaff } = await requireUser();
  const current: SP = {
    sport: searchParams.sport,
    niveau: searchParams.niveau,
    muscle: searchParams.muscle,
    q: searchParams.q,
    materiel: searchParams.materiel,
  };

  let query = supabase.from("exercises").select("id,name,sports,level,description,primary_muscles,image_url,equipment").order("name");
  if (current.sport) query = query.contains("sports", [current.sport]);
  if (current.niveau) query = query.eq("level", current.niveau);
  if (current.muscle) query = query.contains("primary_muscles", [current.muscle]);
  if (current.q) query = query.ilike("name", `%${current.q}%`);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const exercises = ((data ?? []) as Pick<Exercise, "id" | "name" | "sports" | "level" | "description" | "primary_muscles" | "image_url" | "equipment">[]).filter(
    (ex) => !current.materiel || equipmentGroups(ex.equipment).includes(current.materiel)
  );

  const showTennisLevels = !current.sport || current.sport === "tennis";
  // Nombre d'exercices par sport (tuiles du haut)
  const { data: allSports } = current.sport || current.q || current.niveau || current.muscle || current.materiel ? { data: null } : await supabase.from("exercises").select("sports");
  const counts = new Map<string, number>();
  ((allSports ?? []) as { sports: string[] }[]).forEach((r) => r.sports.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1)));
  const st = current.sport ? SPORT_THEMES[current.sport] : null;
  const themeOf = (sp: string[]) => SPORT_THEMES[current.sport ?? sp[0]] ?? { a: "#7c3aed", b: "#dc2626", icon: "dumbbell" as const };

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      {/* Filtres sur le côté */}
      <aside className="space-y-6 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pr-2">
        <form action="/catalogue" className="flex gap-2">
          {current.sport && <input type="hidden" name="sport" value={current.sport} />}
          {current.niveau && <input type="hidden" name="niveau" value={current.niveau} />}
          {current.muscle && <input type="hidden" name="muscle" value={current.muscle} />}
          {current.materiel && <input type="hidden" name="materiel" value={current.materiel} />}
          <input className="input" name="q" defaultValue={current.q} placeholder="Rechercher…" />
        </form>
        <FilterGroup title="Sport" items={[...SPORTS]} param="sport" current={current} />
        <FilterGroup title="Niveau" items={[...GENERAL_LEVELS]} param="niveau" current={current} />
        {showTennisLevels && <FilterGroup title="Tennis jeunes (Galaxie)" items={[...TENNIS_LEVELS]} param="niveau" current={current} />}
        {showTennisLevels && <FilterGroup title="Tennis adultes" items={[...TENNIS_ADULT_LEVELS]} param="niveau" current={current} />}
        <FilterGroup title="Matériel" items={[...EQUIPMENT_GROUPS]} param="materiel" current={current} />
        <FilterGroup title="Muscle principal" items={[...MUSCLES]} param="muscle" current={current} />
      </aside>

      <section>
        {st ? (
          <div className="relative mb-6 overflow-hidden rounded-3xl p-6 shadow-2xl" style={{ background: `linear-gradient(120deg, ${st.a}, ${st.b})` }}>
            <div className="absolute -right-6 -top-6 text-white/15"><Icon name={st.icon} size={180} strokeWidth={1.2} /></div>
            <div className="relative flex flex-wrap items-end justify-between gap-4">
              <div>
                <Link href="/catalogue" className="text-xs font-semibold uppercase tracking-wider text-white/80 hover:text-white">← Tous les sports</Link>
                <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-wide text-white drop-shadow md:text-5xl">{sportLabel(current.sport)}</h1>
                <p className="mt-1 text-sm font-medium text-white/85">
                  {exercises.length} exercice{exercises.length > 1 ? "s" : ""}
                  {current.niveau && ` · ${levelInfo(current.niveau).label}`}
                  {current.q && ` · « ${current.q} »`}
                </p>
              </div>
              {isStaff && <Link href="/catalogue/nouveau" className="btn bg-black/30 text-white backdrop-blur hover:bg-black/45">+ Ajouter un exercice</Link>}
            </div>
          </div>
        ) : (
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="h1">Catalogue</h1>
              <p className="mt-1 text-sm text-zinc-400">
                {exercises.length} exercice{exercises.length > 1 ? "s" : ""}
                {current.niveau && ` · ${levelInfo(current.niveau).label}`}
                {current.q && ` · « ${current.q} »`}
              </p>
            </div>
            {isStaff && (
              <div className="flex flex-wrap gap-2">
                <Link href="/catalogue/videos" className="btn-ghost">🎬 Vidéos à ajouter</Link>
                <Link href="/catalogue/nouveau" className="btn-primary">
                  + Ajouter un exercice
                </Link>
              </div>
            )}
          </div>
        )}

        {!current.sport && !current.q && (
          <Link href="/catalogue/prepa" className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-arrow-500/40 bg-gradient-to-r from-arrow-600/20 to-transparent px-5 py-4 transition hover:border-arrow-500">
            <span>
              <span className="block font-display text-lg font-bold uppercase text-white">🎯 Prépa physique par sport</span>
              <span className="text-sm text-zinc-400">Football, rugby, basket, tennis, natation, combat, ski… classés par qualité physique</span>
            </span>
            <span className="text-arrow-400">→</span>
          </Link>
        )}

        {counts.size > 0 && (
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {SPORTS.map((sp) => {
              const t = SPORT_THEMES[sp.slug];
              if (!t) return null;
              return (
                <Link
                  key={sp.slug}
                  href={`/catalogue?sport=${sp.slug}`}
                  className="group relative h-24 overflow-hidden rounded-2xl p-3 shadow-lg transition hover:-translate-y-0.5 hover:shadow-2xl"
                  style={{ background: `linear-gradient(135deg, ${t.a}, ${t.b})` }}
                >
                  <span className="absolute -bottom-3 -right-3 text-white/20 transition group-hover:scale-110"><Icon name={t.icon} size={72} strokeWidth={1.4} /></span>
                  <span className="relative block font-display text-lg font-bold uppercase leading-tight text-white drop-shadow">{sp.label}</span>
                  <span className="relative text-xs font-semibold text-white/80">{counts.get(sp.slug) ?? 0} exercices</span>
                </Link>
              );
            })}
          </div>
        )}

        {exercises.length === 0 ? (
          <div className="card text-center text-zinc-400">Aucun exercice ne correspond à ces filtres.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {exercises.map((ex) => {
              const lvl = levelInfo(ex.level);
              return (
                <Link
                  key={ex.id}
                  href={`/catalogue/${ex.id}`}
                  className="card group flex flex-col overflow-hidden hover:-translate-y-0.5"
                >
                  {ex.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ex.image_url} alt="" className="-mx-5 -mt-5 mb-4 h-36 w-[calc(100%+2.5rem)] rounded-t-2xl object-cover" />
                  ) : (
                    (() => {
                      const t = themeOf(ex.sports);
                      return (
                        <div className="relative -mx-5 -mt-5 mb-4 h-16 overflow-hidden rounded-t-2xl" style={{ background: `linear-gradient(120deg, ${t.a}cc, ${t.b}99)` }}>
                          <span className="absolute -bottom-4 right-3 text-white/30 transition duration-300 group-hover:-translate-y-1 group-hover:text-white/50">
                            <Icon name={t.icon} size={64} strokeWidth={1.4} />
                          </span>
                        </div>
                      );
                    })()
                  )}
                  <div className="mb-2 flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: lvl.color }} />
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{lvl.label}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold uppercase tracking-wide transition group-hover:text-white">{ex.name}</h2>
                  {ex.description && <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{ex.description}</p>}
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                    {ex.sports.slice(0, 3).map((s) => (
                      <span
                        key={s}
                        className="chip"
                        style={SPORT_THEMES[s] ? { borderColor: `${SPORT_THEMES[s].a}66`, color: SPORT_THEMES[s].a, background: `${SPORT_THEMES[s].a}14` } : undefined}
                      >
                        {sportLabel(s)}
                      </span>
                    ))}
                    {ex.sports.length > 3 && <span className="chip">+{ex.sports.length - 3}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

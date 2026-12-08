import Link from "next/link";
import { Icon } from "@/components/Icon";
import { SPORT_THEMES } from "@/lib/theme";
import { requireUser } from "@/lib/auth";
import { sportLabel } from "@/lib/constants";
import { BUILTIN_PROGRAMS } from "@/lib/programs";

export default async function ProgrammesPage() {
  const { supabase, user } = await requireUser();
  const [{ data: t }, { data: p }] = await Promise.all([
    supabase.from("session_templates").select("id, title, sport, created_at, content").eq("owner_id", user.id).order("created_at", { ascending: false }),
    supabase.from("programs").select("id, name, sport, weeks, per_week, description").eq("owner_id", user.id).order("created_at", { ascending: false }),
  ]);
  const templates = (t ?? []) as { id: string; title: string; sport: string | null; content: { exercises: unknown[]; blocks: unknown[] } }[];
  const programs = (p ?? []) as { id: string; name: string; sport: string | null; weeks: number; per_week: number | null; description: string | null }[];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">Programmes</h1>
          <p className="text-sm text-zinc-400">Séances modèles réutilisables, cycles sur plusieurs semaines et programmes Arrow prêts à l&apos;emploi.</p>
        </div>
        <Link href="/programmes/nouveau" className="btn-primary">+ Créer un cycle</Link>
      </div>

      <section>
        <h2 className="card-title mb-3">Programmes Arrow clés en main</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BUILTIN_PROGRAMS.map((b) => {
            const th = SPORT_THEMES[b.sport] ?? { a: "#7c3aed", b: "#dc2626", icon: "layers" as const };
            return (
              <Link key={b.slug} href={`/programmes/arrow/${b.slug}`} className="card group flex flex-col overflow-hidden hover:-translate-y-0.5" style={{ borderColor: `${th.a}40` }}>
                <div className="relative -mx-5 -mt-5 mb-4 flex h-20 items-end overflow-hidden px-5 pb-2" style={{ background: `linear-gradient(120deg, ${th.a}, ${th.b})` }}>
                  <span className="absolute -right-3 -top-3 text-white/25 transition duration-300 group-hover:scale-110"><Icon name={th.icon} size={84} strokeWidth={1.4} /></span>
                  <p className="relative text-xs font-bold uppercase tracking-wider text-white drop-shadow">{sportLabel(b.sport)} · {b.level}</p>
                </div>
                <h3 className="font-display text-xl font-bold uppercase leading-tight group-hover:text-white">{b.name}</h3>
                <p className="mt-1 text-sm text-zinc-400">{b.summary}</p>
                <p className="mt-auto pt-3 text-xs font-semibold" style={{ color: th.a }}>{b.weeks} semaines · {b.perWeek} séances / sem</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="card-title mb-3">Mes cycles</h2>
        {programs.length === 0 ? (
          <p className="text-sm text-zinc-500">Aucun cycle pour l&apos;instant. Crée-en un à partir de tes séances modèles, ou copie un programme Arrow pour le modifier.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {programs.map((x) => (
              <Link key={x.id} href={`/programmes/cycle/${x.id}`} className="card hover:border-arrow-500/60">
                <h3 className="font-semibold">{x.name}</h3>
                <p className="text-xs text-zinc-500">{[sportLabel(x.sport), `${x.weeks} sem.`, x.per_week ? `${x.per_week} séances/sem` : null].filter(Boolean).join(" · ")}</p>
                {x.description && <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{x.description}</p>}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="card-title mb-3">Mes séances modèles</h2>
        {templates.length === 0 ? (
          <p className="text-sm text-zinc-500">Ouvre une séance et clique sur « Enregistrer comme modèle » pour la réutiliser en 1 clic.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((x) => (
              <Link key={x.id} href={`/programmes/modele/${x.id}`} className="card hover:border-arrow-500/60">
                <h3 className="font-semibold">{x.title}</h3>
                <p className="text-xs text-zinc-500">
                  {[sportLabel(x.sport), `${x.content.exercises?.length ?? 0} exercice(s)`, x.content.blocks?.length ? `${x.content.blocks.length} bloc(s)` : null].filter(Boolean).join(" · ")}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

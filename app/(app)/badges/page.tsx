import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { badgeStats, computeBadges } from "@/lib/badges";

export default async function BadgesPage({ searchParams }: { searchParams: { u?: string } }) {
  const { supabase, user } = await requireUser();
  const who = searchParams.u ?? user.id;
  const { data: prof } = searchParams.u ? await supabase.from("profiles").select("full_name").eq("id", who).maybeSingle() : { data: null };
  const st = await badgeStats(supabase, who);
  const badges = computeBadges(st);
  const earned = badges.filter((b) => b.earned).length;
  const families = Array.from(new Set(badges.map((b) => b.family)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Badges & séries{prof?.full_name ? ` — ${prof.full_name}` : ""}</h1>
        <p className="text-sm text-zinc-400">{earned} badge{earned > 1 ? "s" : ""} sur {badges.length}. Ils se débloquent tout seuls à partir de tes séances, tests et suivis.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { icon: "🔥", label: "Jours d'affilée", v: st.dayStreak, best: st.bestDayStreak, hint: "avec une séance faite" },
          { icon: "📈", label: "Semaines d'affilée", v: st.weekStreak, best: st.bestWeekStreak, hint: "avec 2 séances ou plus" },
          { icon: "💪", label: "Séances faites", v: st.sessions, best: null, hint: `${st.sports} sport${st.sports > 1 ? "s" : ""} différent${st.sports > 1 ? "s" : ""}` },
          { icon: "🚀", label: "Records battus", v: st.prs, best: null, hint: `${st.testTypes} test${st.testTypes > 1 ? "s" : ""} différent${st.testTypes > 1 ? "s" : ""}` },
        ].map((k) => (
          <div key={k.label} className="card">
            <p className="text-sm text-zinc-400">{k.icon} {k.label}</p>
            <p className="font-display text-4xl font-bold text-white">{k.v}</p>
            <p className="text-xs text-zinc-500">{k.hint}{k.best != null ? ` · record : ${k.best}` : ""}</p>
          </div>
        ))}
      </div>

      {families.map((f) => (
        <div key={f}>
          <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.2em] text-zinc-400">{f}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {badges.filter((b) => b.family === f).map((b) => (
              <div key={b.slug} className={`rounded-2xl border p-4 text-center transition ${b.earned ? "border-arrow-500/50 bg-gradient-to-b from-arrow-600/25 to-transparent" : "border-white/10 bg-white/[0.03]"}`}>
                <div className={`text-4xl ${b.earned ? "" : "opacity-30 grayscale"}`}>{b.icon}</div>
                <p className={`mt-2 text-sm font-semibold ${b.earned ? "text-white" : "text-zinc-400"}`}>{b.title}</p>
                <p className="text-[11px] text-zinc-500">{b.desc}</p>
                {!b.earned && (
                  <div className="mt-2">
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-arrow-500" style={{ width: `${Math.round((b.current / b.target) * 100)}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500">{b.current} / {b.target}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      <Link href="/tableau-de-bord" className="text-sm text-zinc-400 hover:text-white">← Tableau de bord</Link>
    </div>
  );
}

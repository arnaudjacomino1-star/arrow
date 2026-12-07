import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { BENCHMARKS } from "@/lib/benchmarks";

export default async function WodsPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("wod_scores").select("wod, score_text, value, rx").eq("user_id", user.id);
  const mine = (data ?? []) as { wod: string; score_text: string; value: number; rx: boolean }[];
  const families = ["Girls", "Heroes", "Classiques"] as const;
  return (
    <div className="space-y-8">
      <Link href="/sports" className="text-sm text-zinc-400 hover:text-white">← Sports</Link>
      <div>
        <h1 className="h1">🔥 WODs de référence</h1>
        <p className="text-sm text-zinc-400">Les benchmarks CrossFit pour mesurer ta progression. Programme-les en 1 clic (chrono inclus) et compare-toi.</p>
      </div>
      {families.map((f) => (
        <section key={f}>
          <h2 className="card-title mb-3">{f === "Girls" ? "Les « Girls »" : f === "Heroes" ? "Les « Heroes »" : "Classiques"}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BENCHMARKS.filter((b) => b.family === f).map((b) => {
              const scores = mine.filter((m) => m.wod === b.slug);
              const best = scores.sort((x, y) => (b.type === "time" ? x.value - y.value : y.value - x.value))[0];
              return (
                <Link key={b.slug} href={`/sports/wods/${b.slug}`} className="card group hover:border-arrow-500/60">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xl font-bold uppercase group-hover:text-arrow-400">{b.name}</h3>
                    {best && <span className="rounded-full bg-arrow-600/20 px-2 py-0.5 text-xs font-semibold text-arrow-400">🏆 {best.score_text}{best.rx ? "" : " (sc)"}</span>}
                  </div>
                  <p className="mt-1 text-sm text-zinc-400">{b.rx}</p>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

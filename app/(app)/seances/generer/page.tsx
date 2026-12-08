import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { EQUIPMENT_GROUPS, levelInfo } from "@/lib/constants";
import { DURATIONS, FOCUS, GOALS, generateSession, type CatEx } from "@/lib/generator";
import { myPeople } from "@/lib/people";
import { qualityInfo } from "@/lib/strength";
import { today } from "@/lib/utils";
import { saveGenerated } from "./actions";

type SP = { goal?: string; focus?: string; duration?: string; eq?: string | string[]; level?: string; seed?: string; date?: string; for?: string; erreur?: string; go?: string; eqset?: string };

const LEVELS = [
  { slug: "debutant", label: "Débutant" },
  { slug: "intermediaire", label: "Intermédiaire" },
  { slug: "confirme", label: "Confirmé" },
  { slug: "expert", label: "Expert" },
];

export default async function GenererPage({ searchParams }: { searchParams: SP }) {
  const { supabase, user, profile, isStaff } = await requireUser();
  const goal = GOALS.some((g) => g.slug === searchParams.goal) ? searchParams.goal! : "hypertrophie";
  const focus = FOCUS.some((f) => f.slug === searchParams.focus) ? searchParams.focus! : "full";
  const duration = DURATIONS.includes(Number(searchParams.duration)) ? Number(searchParams.duration) : 45;
  const eqRaw = searchParams.eq;
  const equipment = searchParams.eqset ? (Array.isArray(eqRaw) ? eqRaw : eqRaw ? [eqRaw] : []) : EQUIPMENT_GROUPS.map((e) => e.slug as string);
  const profLevel = LEVELS.some((l) => l.slug === profile.level) ? (profile.level as string) : "intermediaire";
  const level = LEVELS.some((l) => l.slug === searchParams.level) ? searchParams.level! : profLevel;
  const seed = Number(searchParams.seed) || 1;
  const date = searchParams.date || today();
  const forId = isStaff ? searchParams.for ?? "" : "";

  const { athletes } = await myPeople(supabase, user.id, isStaff);
  const opts = { goal, focus, duration, equipment, level, seed };

  let preview: ReturnType<typeof generateSession> | null = null;
  if (searchParams.go) {
    const { data } = await supabase.from("exercises").select("id,name,sports,level,primary_muscles,equipment");
    preview = generateSession((data ?? []) as CatEx[], opts);
  }

  const qs = (over: Record<string, string | number>) => {
    const p = new URLSearchParams();
    const base: Record<string, string | number> = { goal, focus, duration, level, seed, date, go: 1, eqset: 1, ...(forId ? { for: forId } : {}), ...over };
    Object.entries(base).forEach(([k, v]) => p.set(k, String(v)));
    equipment.forEach((e) => p.append("eq", e));
    return `/seances/generer?${p.toString()}`;
  };
  const chip = "cursor-pointer rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-300 transition hover:border-white/30 has-[:checked]:border-arrow-500 has-[:checked]:bg-arrow-600/20 has-[:checked]:text-white";

  return (
    <div className="space-y-6">
      <Link href="/seances" className="text-sm text-zinc-400 hover:text-white">← Calendrier</Link>
      <div>
        <h1 className="h1">Générer une séance</h1>
        <p className="text-sm text-zinc-400">Choisis ton objectif, ton temps et ton matériel : l&apos;appli construit la séance avec les exercices du catalogue.</p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <form action="/seances/generer" className="card space-y-5">
        <input type="hidden" name="go" value="1" />
        <input type="hidden" name="eqset" value="1" />
        <div>
          <h2 className="label">Objectif</h2>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {GOALS.map((g) => (
              <label key={g.slug} className={chip}>
                <input type="radio" name="goal" value={g.slug} defaultChecked={goal === g.slug} className="sr-only" />
                <span className="block font-semibold">{g.label}</span>
                <span className="text-xs text-zinc-400">{g.desc}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <h2 className="label">Zone travaillée</h2>
            <select name="focus" defaultValue={focus} className="input mt-2">
              {FOCUS.map((f) => <option key={f.slug} value={f.slug}>{f.label}</option>)}
            </select>
            <p className="mt-1 text-xs text-zinc-500">Ignoré pour Cardio et Mobilité.</p>
          </div>
          <div>
            <h2 className="label">Durée totale</h2>
            <select name="duration" defaultValue={duration} className="input mt-2">
              {DURATIONS.map((d) => <option key={d} value={d}>{d} min</option>)}
            </select>
          </div>
          <div>
            <h2 className="label">Niveau</h2>
            <select name="level" defaultValue={level} className="input mt-2">
              {LEVELS.map((l) => <option key={l.slug} value={l.slug}>{l.label}</option>)}
            </select>
          </div>
          <div>
            <h2 className="label">Date</h2>
            <input type="date" name="date" defaultValue={date} className="input mt-2" />
          </div>
          {isStaff && athletes.length > 0 && (
            <div className="md:col-span-2">
              <h2 className="label">Pour qui ?</h2>
              <select name="for" defaultValue={forId} className="input mt-2">
                <option value="">Moi</option>
                {athletes.map((a) => <option key={a.id} value={a.id}>{a.full_name ?? "Athlète"}</option>)}
              </select>
            </div>
          )}
        </div>

        <div>
          <h2 className="label">Matériel disponible</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {EQUIPMENT_GROUPS.map((e) => (
              <label key={e.slug} className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-200 has-[:checked]:border-arrow-500 has-[:checked]:bg-arrow-600/20">
                <input type="checkbox" name="eq" value={e.slug} defaultChecked={equipment.includes(e.slug)} className="accent-arrow-500" />
                {e.label}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-zinc-500">Les exercices au poids du corps sont toujours possibles.</p>
        </div>

        <button className="btn-primary w-full sm:w-auto">⚡ Générer la séance</button>
      </form>

      {preview && (
        <div className="card space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">{preview.title}</h2>
              <p className="text-sm text-zinc-400">{duration} min · {levelInfo(level).label} · {preview.exercises.length} exercices</p>
            </div>
            <Link href={qs({ seed: seed + 1 })} className="btn-ghost">🎲 Autre proposition</Link>
          </div>
          {preview.warnings.map((w) => <p key={w} className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">{w}</p>)}
          {preview.notes && <p className="text-sm text-zinc-400">{preview.notes}</p>}

          {preview.blocks.length > 0 && (
            <div className="space-y-1 text-sm">
              {preview.blocks.map((b, i) => (
                <p key={i}><span className="font-semibold text-white">Bloc {b.name} · {b.format.toUpperCase()}</span>{b.duration_sec ? ` ${Math.round(b.duration_sec / 60)} min` : ""}{b.rounds ? ` · ${b.rounds} tours` : ""} — <span className="text-zinc-400">{b.description}</span></p>
              ))}
            </div>
          )}

          <ol className="space-y-2">
            {preview.exercises.map((e, i) => {
              const q = qualityInfo(e.quality);
              return (
                <li key={i} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <div className="min-w-0">
                    <Link href={`/catalogue/${e.exercise_id}`} className="font-semibold text-white hover:underline">{i + 1}. {e.name}</Link>
                    <p className="text-xs text-zinc-400">
                      {e.block != null && preview!.blocks[e.block] ? `Bloc ${preview!.blocks[e.block].name} · ` : ""}
                      {e.sets && e.sets > 1 ? `${e.sets} × ` : ""}{e.reps}
                      {e.intensity_type === "rpe" && e.intensity_value ? ` · RPE ${e.intensity_value}` : ""}
                      {e.intensity_type === "rir" && e.intensity_value != null ? ` · ${e.intensity_value} RIR` : ""}
                      {e.rest_sec ? ` · repos ${e.rest_sec >= 60 ? `${Math.round(e.rest_sec / 60 * 10) / 10} min` : `${e.rest_sec} s`}` : ""}
                    </p>
                    {e.notes && <p className="text-xs text-zinc-500">{e.notes}</p>}
                  </div>
                  {q && <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${q.color}33`, color: q.color }}>{q.label}</span>}
                </li>
              );
            })}
          </ol>

          {preview.exercises.length > 0 && (
            <form action={saveGenerated} className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
              <input type="hidden" name="goal" value={goal} />
              <input type="hidden" name="focus" value={focus} />
              <input type="hidden" name="duration" value={duration} />
              <input type="hidden" name="eq" value={equipment.join(",")} />
              <input type="hidden" name="level" value={level} />
              <input type="hidden" name="seed" value={seed} />
              <input type="hidden" name="date" value={date} />
              {forId && <input type="hidden" name="for" value={forId} />}
              <button className="btn-primary">✅ Ajouter au calendrier le {date.split("-").reverse().join("/")}</button>
              <p className="text-xs text-zinc-500">Tu pourras ensuite modifier les exercices, les charges et les séries dans la séance.</p>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

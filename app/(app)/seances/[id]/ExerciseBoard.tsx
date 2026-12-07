import Link from "next/link";
import { LiveForm } from "@/components/LiveForm";
import { PrescriptionFields } from "@/components/PrescriptionFields";
import { SetTracker } from "@/components/SetTracker";
import { VideoUpload } from "@/components/VideoUpload";
import { WodTimer } from "@/components/WodTimer";
import { sportLabel } from "@/lib/constants";
import { BLOCK_FORMATS, blockFormat, blockSummary, intensityText, qualityInfo, targetKg, vmaFromText, vmaTarget, type RefMax } from "@/lib/strength";
import { warmup } from "@/lib/programs";
import type { SessionBlock, SessionExercise, WorkoutSession } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import {
  addBlock,
  addSessionExercise,
  deleteBlock,
  removeSessionExercise,
  saveBlockScoreForm,
  toggleExerciseDone,
  updateBlock,
  updateSessionExercise,
} from "../actions";

type Cat = { id: string; name: string; sports: string[] };

function BlockFields({ b }: { b?: SessionBlock }) {
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
        <input className="input" name="name" placeholder="Nom (A, WOD, Finisher…)" defaultValue={b?.name ?? ""} />
        <select className="input" name="format" defaultValue={b?.format ?? "amrap"}>
          {BLOCK_FORMATS.map((f) => <option key={f.slug} value={f.slug}>{f.label} — {f.desc}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className="text-xs text-zinc-400">Durée (min)<input className="input mt-1" name="duration_min" placeholder="AMRAP / EMOM" defaultValue={b?.duration_sec ? b.duration_sec / 60 : ""} /></label>
        <label className="text-xs text-zinc-400">Toutes les (s)<input className="input mt-1" name="interval_sec" inputMode="numeric" placeholder="EMOM : 60" defaultValue={b?.interval_sec ?? ""} /></label>
        <label className="text-xs text-zinc-400">Tours<input className="input mt-1" name="rounds" inputMode="numeric" placeholder="Tabata : 8" defaultValue={b?.rounds ?? ""} /></label>
        <label className="text-xs text-zinc-400">Effort (s)<input className="input mt-1" name="work_sec" inputMode="numeric" placeholder="Tabata : 20" defaultValue={b?.work_sec ?? ""} /></label>
        <label className="text-xs text-zinc-400">Repos (s)<input className="input mt-1" name="rest_sec" inputMode="numeric" placeholder="Tabata : 10" defaultValue={b?.rest_sec ?? ""} /></label>
        <label className="text-xs text-zinc-400">Time cap (min)<input className="input mt-1" name="cap_min" placeholder="For Time" defaultValue={b?.cap_sec ? b.cap_sec / 60 : ""} /></label>
      </div>
      <textarea className="input min-h-[70px]" name="description" placeholder={"Le WOD en clair, ex :\n21-15-9 Thrusters 43/30 kg + Pull-ups"} defaultValue={b?.description ?? ""} />
      <p className="text-xs text-zinc-500">Laisse vide ce qui ne sert pas : les valeurs standard du format sont utilisées (Tabata 8 × 20 s / 10 s, EMOM toutes les 60 s…).</p>
    </div>
  );
}

export function ExerciseBoard({
  s,
  items,
  blocks,
  catalogue,
  refs,
  prevBest = {},
  viewerId,
  vma,
}: {
  s: WorkoutSession;
  items: SessionExercise[];
  blocks: SessionBlock[];
  catalogue: Cat[];
  refs: Record<string, RefMax | null>;
  prevBest?: Record<string, number | null>;
  viewerId?: string;
  vma?: number | null;
}) {
  const matching = s.sport ? catalogue.filter((e) => e.sports.includes(s.sport!)) : [];
  const others = s.sport ? catalogue.filter((e) => !e.sports.includes(s.sport!)) : catalogue;
  const doneCount = items.filter((i) => i.done).length;
  const blockOptions = blocks.map((b) => ({ id: b.id, label: `${b.name ?? ""} · ${blockFormat(b.format).label}` }));
  const loose = items.filter((i) => !i.block_id || !blocks.some((b) => b.id === i.block_id));

  const renderItem = (it: SessionExercise, i: number) => {
    const name = it.exercises?.name ?? it.custom_name ?? "Exercice";
    const ref = refs[it.id] ?? null;
    const kg = targetKg(it.intensity_type, it.intensity_value, it.reps, ref?.value);
    const q = qualityInfo(it.quality);
    const presc = intensityText(it.intensity_type, it.intensity_value);
    const planned = [
      it.sets && it.reps ? `${it.sets} × ${it.reps}` : it.sets ? `${it.sets} séries` : it.reps,
      presc ? `@ ${presc}` : null,
      kg && it.intensity_type !== "kg" ? `→ ${kg} kg` : null,
      it.load,
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <li key={it.id} className={`rounded-lg border px-3 py-2.5 ${it.done ? "border-emerald-600/40 bg-emerald-600/10" : "border-night-600 bg-night-950/50"}`}>
        <div className="flex items-start gap-3">
          <form action={toggleExerciseDone}>
            <input type="hidden" name="id" value={it.id} />
            <input type="hidden" name="session_id" value={s.id} />
            <input type="hidden" name="done" value={String(it.done)} />
            <button
              aria-label={it.done ? "Marquer non fait" : "Marquer fait"}
              className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm font-bold ${it.done ? "border-emerald-500 bg-emerald-500 text-night-950" : "border-night-500 text-zinc-500 hover:border-emerald-500"}`}
            >
              {it.done ? "✓" : i + 1}
            </button>
          </form>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {it.exercises ? (
                <Link href={`/catalogue/${it.exercises.id}`} className="font-semibold hover:text-arrow-400">{name}</Link>
              ) : (
                <span className="font-semibold">{name}</span>
              )}
              {q && (
                <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${q.color}26`, color: q.color }}>
                  {q.label}
                </span>
              )}
            </div>
            <p className="text-sm text-zinc-300">
              {planned || "—"}
              {it.rest_sec ? <span className="text-zinc-500"> · récup {it.rest_sec >= 60 ? `${Math.floor(it.rest_sec / 60)}:${String(it.rest_sec % 60).padStart(2, "0")}` : `${it.rest_sec} s`}</span> : null}
              {it.tempo ? <span className="text-zinc-500"> · tempo {it.tempo}</span> : null}
            </p>
            {(it.intensity_type === "pct" || it.intensity_type === "rpe" || it.intensity_type === "rir") && (
              <p className="text-xs text-zinc-500">
                {ref
                  ? `1RM de référence : ${ref.value} kg (${ref.source === "test" ? "test" : "estimé"} du ${formatDate(ref.date)})`
                  : "Pas encore de 1RM pour cet exercice : ajoute un test dans Records, ou note tes séries (charge + reps) pour qu'il soit estimé."}
              </p>
            )}
            {it.intensity_type === "vma" && (() => {
              const v = vmaTarget(it.intensity_value, vma, it.reps);
              return (
                <p className="text-xs text-sky-300">
                  {v ? `🏃 Allure ${v.pace} (${String(v.kmh).replace(".", ",")} km/h)${v.extra ? ` · ${v.extra}` : ""}` : "Ajoute un test VMA dans Records pour afficher l'allure."}
                </p>
              );
            })()}
            {it.notes && <p className="text-xs text-zinc-500">{it.notes}</p>}
            {(() => {
              const heavy = ["force", "puissance", "hypertrophie", "echec"].includes(it.quality ?? "") || it.intensity_type === "pct" || it.intensity_type === "rpe";
              const w = heavy ? warmup(kg) : [];
              return w.length ? (
                <p className="mt-0.5 text-xs text-amber-300/90">🔥 Échauffement : {w.map((x) => `${x.kg} kg × ${x.reps}`).join(" · ")}</p>
              ) : null;
            })()}
          </div>
          <form action={removeSessionExercise}>
            <input type="hidden" name="id" value={it.id} />
            <input type="hidden" name="session_id" value={s.id} />
            <button className="text-zinc-500 hover:text-arrow-400" aria-label="Retirer">✕</button>
          </form>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer select-none text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-white">✎ Modifier le prévu</summary>
          <LiveForm action={updateSessionExercise} reset={false} className="mt-2 space-y-2 rounded-lg border border-night-600 p-3">
            <input type="hidden" name="id" value={it.id} />
            <input type="hidden" name="session_id" value={s.id} />
            <PrescriptionFields d={it} blocks={blockOptions} oneRm={ref?.value} />
            <button className="btn-primary">Enregistrer</button>
          </LiveForm>
        </details>
        <SetTracker
          key={`${it.id}-${it.sets ?? 1}-${kg ?? ""}`}
          id={it.id}
          sessionId={s.id}
          sets={it.sets}
          reps={it.reps}
          load={it.load}
          restSec={it.rest_sec}
          label={name}
          initial={Array.isArray(it.set_logs) ? it.set_logs : []}
          targetKg={kg}
          prevBest={prevBest[it.id] ?? null}
          plannedLabel={[it.reps ? `${it.reps} reps` : null, kg ? `${kg} kg` : presc ?? it.load].filter(Boolean).join(" @ ")}
        />
      </li>
    );
  };

  return (
    <div className="card">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="card-title">Exercices</h2>
        <span className="flex items-center gap-3 text-sm text-zinc-400">
          <Link href="/records" className="hover:text-arrow-400">🧮 1RM / RPE</Link>
          {items.length > 0 && <span>{doneCount}/{items.length} faits</span>}
        </span>
      </div>

      {items.length === 0 && blocks.length === 0 && (
        <p className="text-sm text-zinc-500">Ajoute un exercice, ou un bloc (AMRAP, EMOM, Tabata, For Time…) ci-dessous.</p>
      )}

      {loose.length > 0 && <ol className="space-y-2">{loose.map((it, i) => renderItem(it, i))}</ol>}

      {blocks.map((b) => {
        const f = blockFormat(b.format);
        const list = items.filter((i) => i.block_id === b.id);
        return (
          <section key={b.id} className="mt-4 rounded-xl border border-violet-500/40 bg-violet-500/5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-display text-lg font-bold uppercase tracking-wide">
                  {b.name && <span className="mr-2 text-arrow-400">{b.name}</span>}
                  {blockSummary(b)}
                </p>
                <p className="text-xs text-zinc-400">{f.desc}</p>
              </div>
              <WodTimer block={b} />
            </div>
            {b.description && <p className="mt-2 whitespace-pre-wrap rounded-lg bg-night-950/60 p-2.5 font-medium">{b.description}</p>}
            {(() => {
              const pc = vmaFromText(b.description);
              const v = pc ? vmaTarget(pc, vma, b.work_sec ? `${b.work_sec} s` : null) : null;
              return v ? <p className="mt-1 text-sm text-sky-300">🏃 {pc} % VMA = {v.pace}{v.extra ? ` · ${v.extra}` : ""}</p> : null;
            })()}
            {list.length > 0 && <ol className="mt-3 space-y-2">{list.map((it, i) => renderItem(it, i))}</ol>}
            {f.score !== "—" && (
              <LiveForm action={saveBlockScoreForm} reset={false} className="mt-3 flex items-center gap-2">
                <input type="hidden" name="id" value={b.id} />
                <input type="hidden" name="session_id" value={s.id} />
                <span className="text-sm text-zinc-400">Score</span>
                <input className="input h-9 flex-1" name="score" placeholder={f.score} defaultValue={b.score ?? ""} />
                <button className="btn-ghost px-3 py-1.5 text-sm">OK</button>
              </LiveForm>
            )}
            <details className="mt-2">
              <summary className="cursor-pointer select-none text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-white">✎ Modifier le bloc</summary>
              <LiveForm action={updateBlock} reset={false} className="mt-2 space-y-2 rounded-lg border border-night-600 p-3">
                <input type="hidden" name="id" value={b.id} />
                <input type="hidden" name="session_id" value={s.id} />
                <BlockFields b={b} />
                <button className="btn-primary">Enregistrer</button>
              </LiveForm>
              <form action={deleteBlock} className="mt-2">
                <input type="hidden" name="id" value={b.id} />
                <input type="hidden" name="session_id" value={s.id} />
                <button className="text-xs text-zinc-500 hover:text-arrow-400">Supprimer ce bloc (les exercices restent dans la séance)</button>
              </form>
            </details>
          </section>
        );
      })}

      <div className="mt-5 grid gap-4 border-t border-night-700 pt-5">
        <details open={items.length === 0} className="rounded-lg">
          <summary className="cursor-pointer select-none font-display text-sm font-semibold uppercase tracking-wider text-zinc-300">+ Ajouter un exercice</summary>
          <LiveForm action={addSessionExercise} className="mt-3 space-y-3">
            <input type="hidden" name="session_id" value={s.id} />
            <div className="grid gap-2 sm:grid-cols-2">
              <select className="input" name="exercise_id" defaultValue="">
                <option value="">— Choisir dans le catalogue —</option>
                {matching.length > 0 && (
                  <optgroup label={sportLabel(s.sport)}>
                    {matching.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </optgroup>
                )}
                <optgroup label={matching.length ? "Autres" : "Catalogue"}>
                  {others.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </optgroup>
              </select>
              <input className="input" name="custom_name" placeholder="…ou exercice libre" />
            </div>
            <PrescriptionFields blocks={blockOptions} />
            <button className="btn-primary">Ajouter</button>
          </LiveForm>
        </details>

        <details className="rounded-lg">
          <summary className="cursor-pointer select-none font-display text-sm font-semibold uppercase tracking-wider text-zinc-300">
            + Ajouter un bloc (AMRAP, EMOM, Tabata, For Time…)
          </summary>
          <LiveForm action={addBlock} className="mt-3 space-y-3">
            <input type="hidden" name="session_id" value={s.id} />
            <BlockFields />
            <button className="btn-primary">Créer le bloc</button>
            <p className="text-xs text-zinc-500">Ensuite, ajoute les exercices du bloc avec « Ajouter un exercice » → choisis le bloc.</p>
          </LiveForm>
        </details>
      </div>
    </div>
  );
}

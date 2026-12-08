import { PrintButton } from "@/components/PrintButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { TargetPicker } from "@/components/TargetPicker";
import { requireUser } from "@/lib/auth";
import { sportLabel } from "@/lib/constants";
import { myPeople } from "@/lib/people";
import { builtin, DOW, type ProgramContent, type SessionContent } from "@/lib/programs";
import { blockSummary, intensityText, qualityInfo } from "@/lib/strength";
import { today } from "@/lib/utils";
import { applyTemplate, assignProgram, copyBuiltin, deleteProgram, deleteTemplate } from "../../actions";

function SessionPreview({ c }: { c: SessionContent }) {
  return (
    <div className="space-y-1.5 text-sm">
      {c.blocks.map((b, i) =>
        b.format === "series" ? null : (
          <p key={i} className="rounded-md bg-violet-500/10 px-2 py-1 text-violet-200">
            <span className="font-semibold">{b.name ? `${b.name} · ` : ""}{blockSummary(b)}</span>
            {b.description ? ` — ${b.description}` : ""}
          </p>
        )
      )}
      {c.exercises.map((e, i) => {
        const q = qualityInfo(e.quality);
        return (
          <p key={i} className="text-zinc-300">
            <span className="font-medium">{e.name}</span>{" "}
            <span className="text-zinc-400">
              {[e.sets && e.reps ? `${e.sets} × ${e.reps}` : e.reps, intensityText(e.intensity_type, e.intensity_value), e.load, e.notes].filter(Boolean).join(" · ")}
            </span>
            {q && <span className="ml-1.5 text-[11px] font-semibold" style={{ color: q.color }}>{q.label}</span>}
          </p>
        );
      })}
    </div>
  );
}

export default async function ProgrammePage({ params, searchParams }: { params: { kind: string; id: string }; searchParams: { ok?: string; erreur?: string } }) {
  const { supabase, user, isStaff } = await requireUser();
  const { kind, id } = params;
  const people = await myPeople(supabase, user.id, isStaff);

  let title = "";
  let subtitle = "";
  let description: string | null = null;
  let template: SessionContent | null = null;
  let program: ProgramContent | null = null;

  if (kind === "modele") {
    const { data } = await supabase.from("session_templates").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    template = data.content as SessionContent;
    title = data.title;
    subtitle = sportLabel(data.sport) || "Séance modèle";
  } else if (kind === "cycle") {
    const { data } = await supabase.from("programs").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    program = data.content as ProgramContent;
    title = data.name;
    subtitle = [sportLabel(data.sport), `${data.weeks} semaines`, data.per_week ? `${data.per_week} séances / sem` : null].filter(Boolean).join(" · ");
    description = data.description;
  } else if (kind === "arrow") {
    const b = builtin(id);
    if (!b) notFound();
    program = b.build();
    title = b.name;
    subtitle = [sportLabel(b.sport), b.level, `${b.weeks} semaines`, `${b.perWeek} séances / sem`].join(" · ");
    description = b.summary;
  } else notFound();

  const weeks = program ? Array.from(new Set(program.sessions.map((s) => s.week))).sort((a, b) => a - b) : [];

  return (
    <div className="space-y-6">
      <Link href="/programmes" className="text-sm text-zinc-400 hover:text-white">← Programmes</Link>
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-arrow-400">{kind === "modele" ? "Séance modèle" : kind === "arrow" ? "Programme Arrow" : "Mon cycle"}</p>
        <h1 className="h1">{title}</h1>
        <p className="text-zinc-400">{subtitle}</p>
        {description && <p className="mt-1 max-w-2xl text-sm text-zinc-300">{description}</p>}
        <div className="mt-3"><PrintButton /></div>
      </div>
      {searchParams.ok && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">✓ {searchParams.ok}</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {template && (
            <div className="card">
              <SessionPreview c={template} />
            </div>
          )}
          {program &&
            weeks.map((w) => (
              <details key={w} open={w === 1} className="card">
                <summary className="cursor-pointer font-display text-lg font-bold uppercase tracking-wide">Semaine {w}</summary>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {program!.sessions
                    .filter((s) => s.week === w)
                    .sort((a, b) => a.dow - b.dow)
                    .map((s, i) => (
                      <div key={i} className="rounded-lg border border-night-600 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{DOW[s.dow]}</p>
                        <p className="mb-1.5 font-semibold">{s.title}</p>
                        <SessionPreview c={s} />
                      </div>
                    ))}
                </div>
              </details>
            ))}
        </div>

        <aside className="space-y-6">
          {template ? (
            <form action={applyTemplate} className="card space-y-3">
              <input type="hidden" name="id" value={id} />
              <h2 className="card-title">Ajouter au calendrier</h2>
              <div>
                <label className="label">Date</label>
                <input className="input" type="date" name="date" defaultValue={today()} required />
              </div>
              <TargetPicker athletes={people.athletes} groups={people.groups} />
              <button className="btn-primary w-full">Programmer</button>
            </form>
          ) : (
            <form action={assignProgram} className="card space-y-3">
              <input type="hidden" name="kind" value={kind} />
              <input type="hidden" name="id" value={id} />
              <h2 className="card-title">Lancer ce programme</h2>
              <div>
                <label className="label">Début (semaine du…)</label>
                <input className="input" type="date" name="start" defaultValue={today()} required />
                <p className="mt-1 text-xs text-zinc-500">Les séances sont placées à partir du lundi de cette semaine.</p>
              </div>
              <TargetPicker athletes={people.athletes} groups={people.groups} />
              <button className="btn-primary w-full">Ajouter toutes les séances au calendrier</button>
              <p className="text-xs text-zinc-500">Les charges en % 1RM et RPE se calculent avec le 1RM de chaque athlète.</p>
            </form>
          )}

          {kind === "arrow" && (
            <form action={copyBuiltin} className="card space-y-2">
              <input type="hidden" name="slug" value={id} />
              <p className="text-sm text-zinc-400">Tu veux l&apos;adapter (jours, exercices) ? Fais-en ta propre copie.</p>
              <button className="btn-ghost w-full">Copier dans mes cycles</button>
            </form>
          )}
          {kind !== "arrow" && (
            <form action={kind === "modele" ? deleteTemplate : deleteProgram}>
              <input type="hidden" name="id" value={id} />
              <ConfirmButton message="Supprimer définitivement ?">Supprimer</ConfirmButton>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}

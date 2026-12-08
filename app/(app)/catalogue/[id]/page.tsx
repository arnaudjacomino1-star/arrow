import Link from "next/link";
import { SportBanner, SportTheme } from "@/components/SportTheme";
import { SPORT_THEMES } from "@/lib/theme";
import { notFound } from "next/navigation";
import { BodyMap } from "@/components/BodyMap";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireUser } from "@/lib/auth";
import { levelInfo, muscleLabel, sportLabel } from "@/lib/constants";
import type { Exercise } from "@/lib/types";
import { embedUrl, isVideoFile } from "@/lib/utils";
import { deleteExercise } from "../actions";

function ListBlock({ title, items, tone = "violet", ordered = false }: { title: string; items: string[]; tone?: "violet" | "red" | "green"; ordered?: boolean }) {
  if (!items?.length) return null;
  const color = { violet: "text-violet-400", red: "text-arrow-400", green: "text-emerald-400" }[tone];
  const bullet = { violet: "bg-violet-500", red: "bg-arrow-500", green: "bg-emerald-500" }[tone];
  return (
    <div className="card">
      <h2 className={`card-title ${color}`}>{title}</h2>
      <ul className="mt-3 space-y-2">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3 text-sm text-zinc-200">
            {ordered ? (
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${bullet} font-display text-xs font-bold text-white`}>{i + 1}</span>
            ) : (
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${bullet}`} />
            )}
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function ExercisePage({ params }: { params: { id: string } }) {
  const { supabase, isStaff } = await requireUser();
  const { data } = await supabase.from("exercises").select("*").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  const ex = data as Exercise;
  const lvl = levelInfo(ex.level);
  const embed = embedUrl(ex.video_url);

  return (
    <div className="space-y-6">
      <Link href="/catalogue" className="text-sm text-zinc-400 hover:text-white">← Catalogue</Link>

      <SportTheme sport={ex.sports[0]} />
      <SportBanner
        sport={ex.sports[0]}
        eyebrow={
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white/60" style={{ background: lvl.color }} />
            {lvl.label}
          </span>
        }
        title={ex.name}
        subtitle={ex.equipment.length > 0 ? `Matériel : ${ex.equipment.join(", ")}` : undefined}
      >
        {isStaff && (
          <>
            <Link href={`/catalogue/${ex.id}/modifier`} className="btn bg-black/30 text-white backdrop-blur hover:bg-black/45">Modifier</Link>
            <form action={deleteExercise}>
              <input type="hidden" name="id" value={ex.id} />
              <ConfirmButton message={`Supprimer « ${ex.name} » ?`}>Supprimer</ConfirmButton>
            </form>
          </>
        )}
      </SportBanner>
      <div className="flex flex-wrap gap-1.5">
        {ex.sports.map((sp) => (
          <Link
            key={sp}
            href={`/catalogue?sport=${sp}`}
            className="chip"
            style={SPORT_THEMES[sp] ? { borderColor: `${SPORT_THEMES[sp].a}66`, color: SPORT_THEMES[sp].a, background: `${SPORT_THEMES[sp].a}14` } : undefined}
          >
            {sportLabel(sp)}
          </Link>
        ))}
      </div>
      {ex.description && <p className="max-w-3xl text-lg text-zinc-200">{ex.description}</p>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {(embed || isVideoFile(ex.video_url)) && (
            <div className="card overflow-hidden p-0">
              {embed ? (
                <iframe src={embed} className="aspect-video w-full" allowFullScreen title={`Vidéo ${ex.name}`} />
              ) : (
                <video src={ex.video_url!} controls className="aspect-video w-full bg-black" />
              )}
            </div>
          )}
          {ex.video_url && !embed && !isVideoFile(ex.video_url) && (
            <a href={ex.video_url} target="_blank" rel="noreferrer" className="btn-ghost">Voir la vidéo ↗</a>
          )}
          <ListBlock title="Consignes" items={ex.instructions} ordered />
          <div className="grid gap-6 md:grid-cols-2">
            <ListBlock title="Critères de réalisation" items={ex.key_points} />
            <ListBlock title="Critères de réussite" items={ex.success_criteria} tone="green" />
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <ListBlock title="↓ Simplifications" items={ex.simplifications} />
            <ListBlock title="↑ Complexifications" items={ex.progressions} />
          </div>
          <ListBlock title="Erreurs à ne pas faire" items={ex.common_mistakes} tone="red" />
        </div>

        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title">Zones travaillées</h2>
            <div className="mt-4">
              <BodyMap primary={ex.primary_muscles} secondary={ex.secondary_muscles} />
            </div>
            <div className="mt-4 space-y-2 text-sm">
              {ex.primary_muscles.length > 0 && (
                <p><span className="text-arrow-400">Principaux :</span> {ex.primary_muscles.map(muscleLabel).join(", ")}</p>
              )}
              {ex.secondary_muscles.length > 0 && (
                <p><span className="text-violet-400">Secondaires :</span> {ex.secondary_muscles.map(muscleLabel).join(", ")}</p>
              )}
            </div>
          </div>
          {ex.image_url && (
            <div className="card">
              <h2 className="card-title">Schéma</h2>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ex.image_url} alt={`Schéma ${ex.name}`} className="mt-3 w-full rounded-lg" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

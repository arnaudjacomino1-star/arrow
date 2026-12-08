import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { sportLabel } from "@/lib/constants";
import { setExerciseVideo } from "../actions";

/** Les exercices les plus utilisés en séance qui n'ont pas encore de vidéo. */
export default async function VideosAAjouterPage({ searchParams }: { searchParams: { erreur?: string } }) {
  const { supabase } = await requireStaff();
  const [{ data: used }, { data: ex }] = await Promise.all([
    supabase.from("session_exercises").select("exercise_id").not("exercise_id", "is", null).limit(5000),
    supabase.from("exercises").select("id, name, sports, video_url"),
  ]);
  const count = new Map<string, number>();
  ((used ?? []) as { exercise_id: string }[]).forEach((u) => count.set(u.exercise_id, (count.get(u.exercise_id) ?? 0) + 1));
  const all = (ex ?? []) as { id: string; name: string; sports: string[]; video_url: string | null }[];
  const withVideo = all.filter((e) => e.video_url).length;
  const todo = all
    .filter((e) => !e.video_url)
    .sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0) || a.name.localeCompare(b.name))
    .slice(0, 40);

  return (
    <div className="space-y-6">
      <Link href="/catalogue" className="text-sm text-zinc-400 hover:text-white">← Catalogue</Link>
      <div>
        <h1 className="h1">Vidéos à ajouter</h1>
        <p className="text-sm text-zinc-400">
          {withVideo} exercice{withVideo > 1 ? "s" : ""} sur {all.length} ont une vidéo. Voici les plus utilisés en séance qui n&apos;en ont pas encore :
          cherche une démo, copie le lien, colle-le, c&apos;est en ligne pour tout le monde.
        </p>
      </div>
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}

      <div className="space-y-2">
        {todo.map((e) => (
          <div key={e.id} className="card flex flex-col gap-3 md:flex-row md:items-center">
            <div className="min-w-0 md:w-80">
              <Link href={`/catalogue/${e.id}`} className="font-semibold text-white hover:underline">{e.name}</Link>
              <p className="text-xs text-zinc-500">{e.sports.map(sportLabel).join(" · ")} · utilisé {count.get(e.id) ?? 0} fois</p>
            </div>
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${e.name} exercice technique`)}`}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost shrink-0 text-sm"
            >
              🔎 Chercher ↗
            </a>
            <form action={setExerciseVideo} className="flex flex-1 gap-2">
              <input type="hidden" name="id" value={e.id} />
              <input type="hidden" name="back" value="/catalogue/videos" />
              <input name="video_url" className="input" placeholder="Lien YouTube / Vimeo" />
              <button className="btn-primary shrink-0">OK</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}

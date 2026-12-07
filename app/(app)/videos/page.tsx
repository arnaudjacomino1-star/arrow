import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { VideoUpload } from "@/components/VideoUpload";
import { requireUser } from "@/lib/auth";
import { commentVideo, deleteVideo } from "./actions";

type V = { id: string; user_id: string; exercise_name: string | null; path: string; note: string | null; coach_comment: string | null; commented_at: string | null; created_at: string };

export default async function VideosPage({ searchParams }: { searchParams: { u?: string } }) {
  const { supabase, user, isStaff } = await requireUser();
  const who = searchParams.u ?? user.id;
  const mine = who === user.id;
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", who).maybeSingle();
  const { data } = await supabase.from("exercise_videos").select("*").eq("user_id", who).order("created_at", { ascending: false }).limit(60);
  const videos = (data ?? []) as V[];
  // Liens temporaires (1 h) : le stockage est privé
  const { data: signed } = videos.length ? await supabase.storage.from("videos").createSignedUrls(videos.map((v) => v.path), 3600) : { data: [] };
  const urlOf = (path: string) => (signed ?? []).find((s: { path: string | null; signedUrl: string | null }) => s.path === path)?.signedUrl ?? null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {!mine && <Link href={`/athletes/${who}`} className="text-sm text-zinc-400 hover:text-white">← {p?.full_name}</Link>}
      <div>
        <h1 className="h1">{mine ? "Mes vidéos" : `Vidéos de ${p?.full_name ?? "l'athlète"}`}</h1>
        <p className="text-sm text-zinc-400">{mine ? "Filme une série, ton coach la regarde et te donne ses corrections." : "Regarde l'exécution et laisse tes corrections."}</p>
      </div>
      {mine && <VideoUpload userId={user.id} />}
      {videos.length === 0 ? (
        <p className="card text-sm text-zinc-500">Aucune vidéo pour l&apos;instant.</p>
      ) : (
        <div className="space-y-4">
          {videos.map((v) => {
            const url = urlOf(v.path);
            return (
              <div key={v.id} className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{v.exercise_name ?? "Vidéo"}</p>
                  <p className="text-xs text-zinc-500">{new Date(v.created_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}</p>
                </div>
                {url ? <video src={url} controls playsInline preload="metadata" className="max-h-[70vh] w-full rounded-lg bg-black" /> : <p className="text-sm text-zinc-500">Vidéo indisponible.</p>}
                {v.note && <p className="text-sm text-zinc-300">🙋 {v.note}</p>}
                {v.coach_comment && (
                  <p className="rounded-lg border border-arrow-500/40 bg-arrow-500/10 p-2.5 text-sm">
                    <span className="font-semibold text-arrow-400">Coach :</span> <span className="whitespace-pre-wrap">{v.coach_comment}</span>
                  </p>
                )}
                {!mine && isStaff && (
                  <form action={commentVideo} className="flex gap-2">
                    <input type="hidden" name="id" value={v.id} />
                    <textarea className="input min-h-[44px] flex-1" name="comment" defaultValue={v.coach_comment ?? ""} placeholder="Tes corrections : position, trajectoire, tempo…" />
                    <button className="btn-primary self-end">{v.coach_comment ? "Modifier" : "Commenter"}</button>
                  </form>
                )}
                {mine && (
                  <form action={deleteVideo}>
                    <input type="hidden" name="id" value={v.id} />
                    <ConfirmButton message="Supprimer cette vidéo ?" className="text-xs text-zinc-500 hover:text-arrow-400">Supprimer</ConfirmButton>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

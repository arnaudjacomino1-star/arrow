"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addVideo } from "@/app/(app)/videos/actions";
import { createBrowserSupabase } from "@/lib/supabase/client";

// Envoi d'une vidéo d'exécution (directement du téléphone vers le stockage privé).
export function VideoUpload({ userId, exerciseName, sessionExerciseId }: { userId: string; exerciseName?: string | null; sessionExerciseId?: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const router = useRouter();

  const send = async () => {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setState("error");
      setMsg("Vidéo trop lourde (50 Mo max). Coupe-la ou filme en 720p.");
      return;
    }
    setState("sending");
    try {
      const ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${userId}/${Date.now()}.${ext}`;
      const { error } = await createBrowserSupabase().storage.from("videos").upload(path, file, { contentType: file.type || "video/mp4" });
      if (error) throw error;
      await addVideo(path, exerciseName ?? null, sessionExerciseId ?? null, note);
      setState("done");
      setFile(null);
      setNote("");
      router.refresh();
    } catch (e) {
      setState("error");
      setMsg(e instanceof Error ? e.message : "Envoi impossible");
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-night-600 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => input.current?.click()} className="btn-ghost px-3 py-1.5 text-sm">
          🎥 {file ? "Changer la vidéo" : "Choisir / filmer une vidéo"}
        </button>
        {file && <span className="truncate text-xs text-zinc-400">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} Mo</span>}
      </div>
      <input ref={input} type="file" accept="video/*" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setState("idle"); }} />
      {file && (
        <>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Une question pour ton coach ? (ex : mon dos s'arrondit ?)" />
          <button type="button" onClick={send} disabled={state === "sending"} className="btn-primary w-full">
            {state === "sending" ? "Envoi en cours…" : "Envoyer à mon coach"}
          </button>
        </>
      )}
      {state === "done" && <p className="text-xs text-emerald-400">✓ Vidéo envoyée, ton coach est prévenu.</p>}
      {state === "error" && <p className="text-xs text-arrow-400">{msg}</p>}
    </div>
  );
}

"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "./Avatar";

// Réduit la photo (512 px, JPEG) dans le navigateur avant l'envoi : rapide même en 4G.
async function shrink(file: File, max = 512): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = ko;
      i.src = url;
    });
    const side = Math.min(img.width, img.height); // recadrage carré au centre
    const out = Math.min(max, side);
    const c = document.createElement("canvas");
    c.width = out;
    c.height = out;
    c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
    return await new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("Image illisible"))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AvatarUpload({
  url,
  name,
  upload,
  remove,
}: {
  url: string | null;
  name: string | null;
  upload: (fd: FormData) => Promise<void>;
  remove: () => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const onFile = (f: File | undefined) => {
    if (!f) return;
    setError(null);
    start(async () => {
      try {
        const blob = await shrink(f);
        setPreview(URL.createObjectURL(blob));
        const fd = new FormData();
        fd.append("photo", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
        await upload(fd);
        router.refresh();
      } catch {
        setPreview(null);
        setError("Impossible d'envoyer cette photo. Essaie une autre image (JPEG ou PNG).");
      }
    });
  };

  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={() => input.current?.click()} className="group relative" aria-label="Changer la photo">
        <Avatar url={preview ?? url} name={name} size={88} />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-xs font-semibold opacity-0 transition group-hover:opacity-100">
          {pending ? "…" : "Changer"}
        </span>
      </button>
      <div className="space-y-1.5">
        <button type="button" onClick={() => input.current?.click()} className="btn-primary" disabled={pending}>
          {pending ? "Envoi…" : url || preview ? "Changer la photo" : "Ajouter une photo"}
        </button>
        {(url || preview) && !pending && (
          <button
            type="button"
            onClick={() =>
              start(async () => {
                await remove();
                setPreview(null);
                router.refresh();
              })
            }
            className="block text-xs text-zinc-500 hover:text-arrow-400"
          >
            Retirer la photo
          </button>
        )}
        {error && <p className="text-xs text-arrow-400">{error}</p>}
      </div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}

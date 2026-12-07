"use client";

import { Unzip, UnzipInflate, UnzipPassThrough } from "fflate";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppleHealthParser, type HealthImportResult } from "@/lib/appleHealth";
import { importAppleHealth } from "@/app/(app)/sante/actions";

type Step = "choose" | "reading" | "ready" | "sending" | "done" | "error";

function sinceFrom(period: string): string {
  if (period === "all") return "1900-01-01";
  const d = new Date();
  d.setDate(d.getDate() - Number(period));
  return d.toISOString().slice(0, 10);
}

/** Lit le fichier (zip ou xml) par morceaux et envoie chaque ligne au lecteur Apple Santé. */
async function readExport(file: File, parser: AppleHealthParser, onProgress: (p: number) => void) {
  const decoder = new TextDecoder();
  let rest = "";
  const feedText = (text: string, final: boolean) => {
    const lines = (rest + text).split("\n");
    rest = final ? "" : lines.pop() ?? "";
    for (const l of lines) parser.feedLine(l);
  };

  const reader = file.stream().getReader();
  let read = 0;
  const isZip = file.name.toLowerCase().endsWith(".zip");

  if (!isZip) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      read += value.length;
      feedText(decoder.decode(value, { stream: true }), false);
      onProgress(read / file.size);
    }
    feedText(decoder.decode(), true);
    return;
  }

  let found = false;
  let finished = false;
  const unzip = new Unzip();
  unzip.register(UnzipPassThrough);
  unzip.register(UnzipInflate);
  unzip.onfile = (f) => {
    const name = f.name.split("/").pop();
    if (name !== "export.xml" || found) return;
    found = true;
    f.ondata = (err, chunk, final) => {
      if (err) throw err;
      feedText(decoder.decode(chunk, { stream: !final }), final);
      if (final) finished = true;
    };
    f.start();
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      unzip.push(new Uint8Array(0), true);
      break;
    }
    read += value.length;
    unzip.push(value, false);
    onProgress(read / file.size);
    // laisse respirer l'interface
    await new Promise((r) => setTimeout(r, 0));
  }
  if (!found) throw new Error("Le fichier export.xml est introuvable dans ce zip. Vérifie que c'est bien l'export d'Apple Santé.");
  if (!finished) feedText(decoder.decode(), true);
}

export function HealthImport() {
  const router = useRouter();
  const [period, setPeriod] = useState("365");
  const [step, setStep] = useState<Step>("choose");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<HealthImportResult | null>(null);
  const [message, setMessage] = useState("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStep("reading");
    setProgress(0);
    try {
      const parser = new AppleHealthParser(sinceFrom(period));
      await readExport(file, parser, setProgress);
      const r = parser.result();
      if (!r.days.length && !r.sleeps.length && !r.workouts.length) throw new Error("Aucune donnée trouvée sur cette période.");
      setResult(r);
      setStep("ready");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Lecture impossible.");
      setStep("error");
    }
  }

  async function send() {
    if (!result) return;
    setStep("sending");
    const res = await importAppleHealth(result);
    setMessage(res.message);
    setStep(res.ok ? "done" : "error");
    if (res.ok) router.refresh();
  }

  const glucoseDays = result?.days.filter((d) => d.glucose_avg != null).length ?? 0;
  const weightDays = result?.days.filter((d) => d.weight_kg != null).length ?? 0;

  return (
    <div className="card space-y-4">
      <h2 className="card-title">Importer depuis Apple Santé</h2>

      {(step === "choose" || step === "error" || step === "done") && (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-zinc-300">
            <li>Sur l&apos;iPhone, ouvre l&apos;app <b>Santé</b>.</li>
            <li>Touche ta <b>photo de profil</b> en haut à droite.</li>
            <li>Tout en bas : <b>Exporter toutes les données de santé</b>, puis <b>Exporter</b> (ça peut prendre quelques minutes).</li>
            <li>Choisis <b>Enregistrer dans Fichiers</b> (ou envoie-le sur ton Mac par AirDrop).</li>
            <li>Ici, choisis la période puis sélectionne le fichier <b>export.zip</b>.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            <select className="input w-auto" value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="90">3 derniers mois</option>
              <option value="365">12 derniers mois</option>
              <option value="all">Tout l&apos;historique</option>
            </select>
            <label className="btn-primary cursor-pointer">
              Choisir le fichier
              <input type="file" accept=".zip,.xml" className="hidden" onChange={onFile} />
            </label>
          </div>
          <p className="text-xs text-zinc-500">
            Le fichier est lu sur ton appareil. Seuls les résumés par jour sont envoyés à Arrow. Tu peux réimporter quand tu veux : il n&apos;y aura pas de doublons.
          </p>
          {step === "error" && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{message}</p>}
          {step === "done" && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">✅ {message}</p>}
        </>
      )}

      {step === "reading" && (
        <div className="space-y-2">
          <p className="text-sm text-zinc-300">Lecture du fichier… ne ferme pas la page.</p>
          <div className="h-3 overflow-hidden rounded-full bg-night-700">
            <div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-arrow-500 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="text-right text-xs text-zinc-500">{Math.round(progress * 100)} %</p>
        </div>
      )}

      {(step === "ready" || step === "sending") && result && (
        <div className="space-y-3">
          <p className="text-sm text-zinc-300">Voici ce que j&apos;ai trouvé :</p>
          <ul className="grid grid-cols-2 gap-2 text-sm">
            <li className="rounded-lg bg-night-950/60 p-2">📅 <b>{result.days.length}</b> jours d&apos;activité</li>
            <li className="rounded-lg bg-night-950/60 p-2">😴 <b>{result.sleeps.length}</b> nuits</li>
            <li className="rounded-lg bg-night-950/60 p-2">🏃 <b>{result.workouts.length}</b> séances</li>
            <li className="rounded-lg bg-night-950/60 p-2">⚖️ <b>{weightDays}</b> pesées</li>
            {glucoseDays > 0 && <li className="col-span-2 rounded-lg bg-night-950/60 p-2">🩸 <b>{glucoseDays}</b> jours de glycémie</li>}
          </ul>
          <p className="text-xs text-zinc-500">Sources : {result.sources.join(", ")}</p>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={send} disabled={step === "sending"}>
              {step === "sending" ? "Envoi en cours…" : "Envoyer dans Arrow"}
            </button>
            <button className="btn-ghost" onClick={() => setStep("choose")} disabled={step === "sending"}>Annuler</button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { saveBlockScore } from "@/app/(app)/seances/actions";
import { blockFormat, blockSummary } from "@/lib/strength";
import { tick, unlockAudio } from "./RestTimer";

type Block = {
  id: string;
  session_id: string;
  name: string | null;
  format: string;
  duration_sec: number | null;
  interval_sec: number | null;
  work_sec: number | null;
  rest_sec: number | null;
  rounds: number | null;
  cap_sec: number | null;
  description: string | null;
};

type Phase = { kind: "work" | "rest"; sec: number; round: number };

const mmss = (s: number) => {
  const v = Math.max(0, Math.floor(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const r = v % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
};

function buildPhases(b: Block): Phase[] | null {
  const f = blockFormat(b.format);
  const d = f.defaults ?? {};
  if (f.timer === "countdown") return [{ kind: "work", sec: b.duration_sec ?? d.duration_sec ?? 600, round: 1 }];
  if (f.timer !== "intervals") return null;
  if (b.format === "emom") {
    const iv = b.interval_sec ?? d.interval_sec ?? 60;
    const n = Math.max(1, Math.round((b.duration_sec ?? d.duration_sec ?? 600) / iv));
    return Array.from({ length: n }, (_, i) => ({ kind: "work" as const, sec: iv, round: i + 1 }));
  }
  if (b.format === "death_by") {
    const iv = b.interval_sec ?? 60;
    return Array.from({ length: 60 }, (_, i) => ({ kind: "work" as const, sec: iv, round: i + 1 }));
  }
  const work = b.work_sec ?? d.work_sec ?? 20;
  const rest = b.rest_sec ?? d.rest_sec ?? 10;
  const n = b.rounds ?? d.rounds ?? 8;
  const out: Phase[] = [];
  for (let i = 1; i <= n; i++) {
    out.push({ kind: "work", sec: work, round: i });
    if (rest > 0 && i < n) out.push({ kind: "rest", sec: rest, round: i });
  }
  return out;
}

export function WodTimer({ block }: { block: Block }) {
  const f = blockFormat(block.format);
  const [open, setOpen] = useState(false);
  const phases = useMemo(() => buildPhases(block), [block]);
  const total = phases ? phases.reduce((a, p) => a + p.sec, 0) : null;
  const cap = f.timer === "stopwatch" ? block.cap_sec ?? f.defaults?.cap_sec ?? null : null;

  // Temps écoulé calculé depuis l'heure de départ (reste juste écran éteint).
  const [startAt, setStartAt] = useState<number | null>(null);
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [pausedTotal, setPausedTotal] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [rounds, setRounds] = useState(0);
  const [finished, setFinished] = useState<number | null>(null); // secondes au moment de « Terminé »
  const [saved, setSaved] = useState<string | null>(null);
  const lastBeep = useRef<string>("");
  const wakeLock = useRef<{ release: () => Promise<void> } | null>(null);

  const PREP = 3;
  const elapsedRaw = startAt ? ((pausedAt ?? now) - startAt - pausedTotal) / 1000 : 0;
  const elapsed = elapsedRaw - PREP; // négatif pendant le 3-2-1
  const running = startAt != null && pausedAt == null && finished == null;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [running]);

  // Écran allumé pendant le chrono (si le téléphone le permet)
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    if (open && running && nav.wakeLock && !wakeLock.current) {
      nav.wakeLock.request("screen").then((l) => (wakeLock.current = l)).catch(() => {});
    }
    if ((!open || !running) && wakeLock.current) {
      wakeLock.current.release().catch(() => {});
      wakeLock.current = null;
    }
  }, [open, running]);

  // Où en est-on ?
  let display = 0;
  let label = "";
  let sub = "";
  let tone: "prep" | "work" | "rest" | "done" = "work";
  let progress = 0;
  let done = finished != null;
  let phaseIdx = -1;

  if (startAt && elapsed < 0) {
    display = Math.ceil(-elapsed);
    label = "Prêt ?";
    tone = "prep";
  } else if (phases && total != null) {
    if (elapsed >= total) {
      done = true;
      display = 0;
      label = "Terminé !";
      tone = "done";
      progress = 1;
    } else {
      let acc = 0;
      let idx = 0;
      while (idx < phases.length && acc + phases[idx].sec <= elapsed) acc += phases[idx++].sec;
      const p = phases[idx];
      phaseIdx = idx;
      display = p.sec - (elapsed - acc);
      tone = p.kind;
      progress = elapsed / total;
      const totalRounds = phases.filter((x) => x.kind === "work").length;
      if (block.format === "amrap") {
        label = "AMRAP";
        sub = `${rounds} tour${rounds > 1 ? "s" : ""}`;
      } else if (block.format === "death_by") {
        label = `Minute ${p.round}`;
        sub = `${p.round} rep${p.round > 1 ? "s" : ""} à faire`;
      } else {
        label = p.kind === "work" ? "Effort" : "Repos";
        sub = `Tour ${p.round} / ${totalRounds}`;
      }
    }
  } else {
    // Chrono qui monte (For Time, Chipper…)
    const t = finished ?? Math.max(0, elapsed);
    display = t;
    label = block.format === "rft" && block.rounds ? `${rounds} / ${block.rounds} tours` : "For Time";
    sub = cap ? `Cap ${mmss(cap)}` : "";
    progress = cap ? Math.min(1, t / cap) : 0;
    if (cap && t >= cap && finished == null) {
      done = true;
      label = "Time cap !";
      tone = "done";
    }
    if (finished != null) {
      label = cap && finished >= cap ? "Time cap !" : "Terminé !";
      tone = "done";
    }
  }

  // Bips : 3-2-1, changement de phase, 3 dernières secondes
  useEffect(() => {
    if (!running) return;
    const sec = Math.ceil(display);
    const key = `${tone}-${label}-${sub}-${sec}`;
    if (key === lastBeep.current) return;
    lastBeep.current = key;
    if (tone === "prep") tick(false);
    else if (tone === "done") tick(true);
    else if (phases && sec <= 3 && sec >= 1) tick(false);
  }, [display, tone, label, sub, running, phases]);

  // « GO » au départ et à chaque nouvelle phase (effort / repos / minute) = bip aigu
  const phaseKey = startAt && elapsed >= 0 ? (phases ? `p${phaseIdx}` : "sw") : "";
  const lastPhase = useRef("");
  useEffect(() => {
    if (!running || !phaseKey || phaseKey === "p-1") return;
    if (phaseKey !== lastPhase.current) {
      tick(true);
      lastPhase.current = phaseKey;
    }
  }, [phaseKey, running]);

  useEffect(() => {
    if (done && running && f.timer !== "stopwatch") setFinished(Math.min(elapsed, total ?? elapsed));
    if (done && running && f.timer === "stopwatch" && cap) setFinished(cap);
  }, [done, running, elapsed, total, cap, f.timer]);

  const start = () => {
    unlockAudio();
    lastPhase.current = "";
    lastBeep.current = "";
    setFinished(null);
    setSaved(null);
    setRounds(0);
    setPausedTotal(0);
    setPausedAt(null);
    setStartAt(Date.now());
    setNow(Date.now());
  };
  const pause = () => {
    if (pausedAt) {
      setPausedTotal((p) => p + (Date.now() - pausedAt));
      setPausedAt(null);
    } else setPausedAt(Date.now());
  };
  const reset = () => {
    setStartAt(null);
    setPausedAt(null);
    setPausedTotal(0);
    setFinished(null);
    setRounds(0);
    setSaved(null);
  };
  const finish = () => setFinished(Math.max(0, elapsed));

  const scoreText =
    finished == null
      ? ""
      : f.timer === "stopwatch"
        ? cap && finished >= cap
          ? `Cap ${mmss(cap)}${rounds ? ` · ${rounds} tours` : ""}`
          : mmss(finished)
        : block.format === "amrap"
          ? `${rounds} tours`
          : "";
  const [score, setScore] = useState("");
  useEffect(() => setScore(scoreText), [scoreText]);

  if (f.timer === "none") return null;

  const bg =
    tone === "prep" ? "from-zinc-800 to-night-950" : tone === "rest" ? "from-emerald-900 to-night-950" : tone === "done" ? "from-violet-900 to-night-950" : "from-arrow-700 to-night-950";

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-primary px-3 py-1.5 text-sm">
        ⏱ Lancer le chrono
      </button>
      {open && (
        <div className={`fixed inset-0 z-[60] flex flex-col bg-gradient-to-b ${bg} px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]`}>
          <div className="flex items-start justify-between">
            <div>
              <p className="font-display text-sm uppercase tracking-widest text-zinc-300">{block.name ? `${block.name} · ` : ""}{blockSummary(block)}</p>
              {block.description && <p className="mt-1 max-w-xl whitespace-pre-wrap text-sm text-zinc-200">{block.description}</p>}
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-white/20 px-3 py-1 text-sm">Fermer</button>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="font-display text-2xl uppercase tracking-widest text-zinc-200">{startAt ? label : f.label}</p>
            <p className="font-display text-[26vw] font-bold leading-none tabular-nums sm:text-[11rem]">
              {startAt ? (tone === "prep" ? display : mmss(display)) : phases && total ? mmss(phases[0].sec) : "0:00"}
            </p>
            {sub && startAt && <p className="mt-2 text-xl text-zinc-200">{sub}</p>}
            {total != null && startAt && elapsed >= 0 && <p className="mt-1 text-sm text-zinc-400">Total {mmss(Math.max(0, elapsed))} / {mmss(total)}</p>}
            {(progress > 0) && (
              <div className="mt-6 h-2 w-full max-w-md overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-white/80" style={{ width: `${progress * 100}%` }} />
              </div>
            )}
          </div>

          <div className="mx-auto w-full max-w-md space-y-3">
            {startAt && !done && (block.format === "amrap" || block.format === "rft") && (
              <button type="button" onClick={() => setRounds((r) => r + 1)} className="w-full rounded-2xl border-2 border-white/40 bg-white/10 py-5 font-display text-2xl font-bold uppercase">
                + 1 tour ({rounds})
              </button>
            )}
            {!startAt ? (
              <button type="button" onClick={start} className="w-full rounded-2xl bg-white py-4 font-display text-2xl font-bold uppercase text-night-950">Go</button>
            ) : done || finished != null ? (
              <div className="space-y-2 rounded-2xl border border-white/20 bg-black/30 p-3">
                <p className="text-sm text-zinc-300">Ton score ({f.score})</p>
                <div className="flex gap-2">
                  <input className="input flex-1" value={score} onChange={(e) => setScore(e.target.value)} placeholder={f.score} />
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={async () => {
                      await saveBlockScore(block.id, block.session_id, score);
                      setSaved(score);
                    }}
                  >
                    Enregistrer
                  </button>
                </div>
                {saved != null && <p className="text-sm text-emerald-300">✓ Score enregistré</p>}
                <button type="button" onClick={reset} className="btn-ghost w-full">Recommencer</button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={pause} className="btn-ghost py-3">{pausedAt ? "Reprendre" : "Pause"}</button>
                <button type="button" onClick={reset} className="btn-ghost py-3">Remettre à 0</button>
                <button type="button" onClick={finish} className="btn-primary py-3">Terminé</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

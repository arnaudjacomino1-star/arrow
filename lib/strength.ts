// =====================================================================
// Force : 1RM, RPE / RIR, objectifs d'entraînement, formats de blocs (WOD)
// =====================================================================

// ---------- Table RPE (méthode RTS / Tuchscherer) ----------
// Chaque demi-point de RPE et chaque répétition décalent d'un cran dans
// cette suite : % du 1RM pour (reps, RPE).
const RPE_SEQ = [
  100, 97.8, 95.5, 93.9, 92.2, 90.7, 89.2, 87.8, 86.3, 85.0, 83.7, 82.4, 81.1, 79.9, 78.6, 77.4, 76.2, 75.1, 73.9, 72.3, 70.7,
  69.4, 68.0, 66.7, 65.3, 64.0, 62.6, 61.3, 59.9, 58.6, 57.2,
];

export const RPE_VALUES = [10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6];
export const RPE_REPS = Array.from({ length: 12 }, (_, i) => i + 1);

/** % du 1RM pour faire `reps` répétitions à un RPE donné (1-12 reps, RPE 6-10). */
export function pctFromRpe(reps: number, rpe: number): number | null {
  if (!Number.isFinite(reps) || !Number.isFinite(rpe)) return null;
  const r = Math.round(reps);
  const p = Math.round(rpe * 2) / 2;
  if (r < 1 || p < 6 || p > 10) return null;
  if (r > 12) {
    // Au-delà de 12 reps : Epley, en retirant les reps en réserve.
    const total = r + (10 - p);
    return 100 / (1 + total / 30);
  }
  return RPE_SEQ[(r - 1) * 2 + (10 - p) * 2] ?? null;
}

/** 1RM estimé à partir d'une série (charge × reps, RPE facultatif = 10 par défaut). */
export function estimate1RMFromSet(load: number, reps: number, rpe?: number | null): number | null {
  if (!(load > 0) || !(reps >= 1)) return null;
  const pct = pctFromRpe(reps, rpe && rpe >= 6 ? rpe : 10);
  return pct ? (load * 100) / pct : null;
}

export function epley(load: number, reps: number) {
  return reps === 1 ? load : load * (1 + reps / 30);
}
export function brzycki(load: number, reps: number) {
  return reps >= 37 ? load : (load * 36) / (37 - reps);
}

/** Arrondi à la plaque la plus proche (2,5 kg par défaut). */
export function roundTo(kg: number, step = 2.5) {
  return Math.round(kg / step) * step;
}

export function firstInt(s: string | null | undefined): number | null {
  const m = (s ?? "").match(/\d+/);
  return m ? Number(m[0]) : null;
}

// ---------- Prescription ----------
export const INTENSITY_TYPES = [
  { slug: "kg", label: "kg", hint: "Charge fixe" },
  { slug: "pct", label: "% 1RM", hint: "Pourcentage du max" },
  { slug: "rpe", label: "RPE", hint: "Effort ressenti (6 à 10)" },
  { slug: "rir", label: "RIR", hint: "Reps en réserve (0 à 4)" },
  { slug: "vma", label: "% VMA", hint: "Allure de course (ex : 100 = VMA)" },
] as const;
export type IntensityType = (typeof INTENSITY_TYPES)[number]["slug"];

/** Charge cible en kg selon la prescription et le 1RM de référence. */
export function targetKg(
  type: string | null | undefined,
  value: number | null | undefined,
  reps: string | null | undefined,
  oneRm: number | null | undefined
): number | null {
  if (value == null || !Number.isFinite(Number(value))) return null;
  const v = Number(value);
  if (type === "kg") return v;
  if (!oneRm) return null;
  if (type === "pct") return roundTo((oneRm * v) / 100);
  const r = firstInt(reps);
  if (!r) return null;
  const rpe = type === "rir" ? 10 - v : v;
  const pct = pctFromRpe(r, rpe);
  return pct ? roundTo((oneRm * pct) / 100) : null;
}

export function intensityText(type: string | null | undefined, value: number | null | undefined): string | null {
  if (value == null) return null;
  const v = Number(value);
  const n = Number.isInteger(v) ? String(v) : String(v).replace(".", ",");
  if (type === "kg") return `${n} kg`;
  if (type === "pct") return `${n} %`;
  if (type === "rpe") return `RPE ${n}`;
  if (type === "rir") return `RIR ${n}`;
  if (type === "vma") return `${n} % VMA`;
  return null;
}

// ---------- Objectifs (qualités physiques) ----------
export interface Quality {
  slug: string;
  label: string;
  color: string;
  reps: string;
  intensity: string;
  rest: string;
  tip: string;
  suggest?: { reps?: string; type?: IntensityType; value?: number; rest?: number; sets?: number };
}

export const QUALITIES: Quality[] = [
  { slug: "force", label: "Force max", color: "#ef4444", reps: "1 à 5", intensity: "85-100 % · RPE 8-9,5", rest: "3-5 min", tip: "Charges lourdes, technique parfaite, récup complète.", suggest: { sets: 5, reps: "3", type: "pct", value: 85, rest: 180 } },
  { slug: "hypertrophie", label: "Hypertrophie", color: "#a855f7", reps: "6 à 12", intensity: "65-80 % · RPE 7-9 (1-3 RIR)", rest: "60-120 s", tip: "Volume, contrôle de la descente, proche de l'échec.", suggest: { sets: 4, reps: "10", type: "rpe", value: 8, rest: 90 } },
  { slug: "echec", label: "Jusqu'à l'échec", color: "#dc2626", reps: "AMRAP", intensity: "RPE 10 · 0 RIR", rest: "90-180 s", tip: "Dernière série ou finisher. À doser : coûteux en récupération.", suggest: { sets: 1, reps: "AMRAP", type: "rpe", value: 10, rest: 120 } },
  { slug: "puissance", label: "Puissance", color: "#f97316", reps: "1 à 5", intensity: "30-60 % · vitesse max", rest: "2-3 min", tip: "Chaque rep le plus vite possible. Stop si la vitesse chute.", suggest: { sets: 5, reps: "3", type: "pct", value: 50, rest: 150 } },
  { slug: "explosivite", label: "Explosivité", color: "#fb923c", reps: "3 à 6", intensity: "Charge légère ou PDC · intention max", rest: "2-3 min", tip: "Lancers, sauts, haltéro légère : qualité avant quantité.", suggest: { sets: 4, reps: "5", rest: 150 } },
  { slug: "vitesse", label: "Vitesse", color: "#eab308", reps: "Efforts de 3-8 s", intensity: "Maximale", rest: "Complète (1 min / 10 m)", tip: "Sprints courts, frais, récup totale entre chaque.", suggest: { sets: 6, reps: "20 m", rest: 120 } },
  { slug: "pliometrie", label: "Pliométrie", color: "#22c55e", reps: "40-120 contacts / séance", intensity: "Réactif, contacts courts", rest: "1-2 min", tip: "Réception silencieuse, temps de contact minimal.", suggest: { sets: 4, reps: "6", rest: 90 } },
  { slug: "endurance_force", label: "Endurance de force", color: "#06b6d4", reps: "15 à 25+", intensity: "40-65 % · RPE 7-8", rest: "30-60 s", tip: "Tenir la qualité sur la durée, circuits.", suggest: { sets: 3, reps: "20", type: "pct", value: 50, rest: 45 } },
  { slug: "resistance", label: "Résistance (lactique)", color: "#0ea5e9", reps: "30 s à 2 min d'effort", intensity: "Très élevée", rest: "1:1 à 1:3", tip: "Efforts intenses répétés, tolérance à l'acidité.", suggest: { sets: 6, reps: "45 s", rest: 90 } },
  { slug: "aerobie", label: "Endurance aérobie", color: "#3b82f6", reps: "Continu ou intervalles longs", intensity: "Zone 2 à seuil", rest: "—", tip: "Base cardio : on peut parler (Z2) ou c'est dur mais tenable (seuil)." },
  { slug: "technique", label: "Technique", color: "#94a3b8", reps: "Variable", intensity: "Légère · RPE 5-6", rest: "Libre", tip: "Apprentissage du geste, jamais fatigué." },
  { slug: "isometrie", label: "Gainage / isométrie", color: "#64748b", reps: "Tenues de 10-60 s", intensity: "Contrôlée", rest: "30-60 s", tip: "Respiration maîtrisée, position parfaite.", suggest: { sets: 3, reps: "30 s", rest: 45 } },
  { slug: "mobilite", label: "Mobilité", color: "#14b8a6", reps: "Tenues ou reps lentes", intensity: "Douce", rest: "Libre", tip: "Amplitude active, sans douleur." },
];

export const qualityInfo = (slug: string | null | undefined) => QUALITIES.find((q) => q.slug === slug) ?? null;

// ---------- Formats de blocs (CrossFit, conditioning…) ----------
export interface BlockFormat {
  slug: string;
  label: string;
  desc: string;
  fields: ("duration" | "interval" | "work" | "rest" | "rounds" | "cap")[];
  timer: "countdown" | "intervals" | "stopwatch" | "none";
  defaults?: Partial<Record<"duration_sec" | "interval_sec" | "work_sec" | "rest_sec" | "rounds" | "cap_sec", number>>;
  score: string; // ce qu'on note comme résultat
}

export const BLOCK_FORMATS: BlockFormat[] = [
  { slug: "series", label: "Séries classiques", desc: "Séries × reps avec récup entre les séries.", fields: [], timer: "none", score: "—" },
  { slug: "superset", label: "Superset / Circuit", desc: "Exercices enchaînés sans pause, récup à la fin du tour.", fields: ["rounds", "rest"], timer: "none", defaults: { rounds: 3, rest_sec: 90 }, score: "—" },
  { slug: "amrap", label: "AMRAP", desc: "Un maximum de tours / reps dans le temps imparti.", fields: ["duration"], timer: "countdown", defaults: { duration_sec: 720 }, score: "Tours + reps" },
  { slug: "emom", label: "EMOM", desc: "Every Minute On the Minute : le travail démarre à chaque minute, le reste = récup.", fields: ["duration", "interval"], timer: "intervals", defaults: { duration_sec: 600, interval_sec: 60 }, score: "Réussi / tenu jusqu'à…" },
  { slug: "tabata", label: "Tabata", desc: "8 tours de 20 s d'effort / 10 s de repos.", fields: ["work", "rest", "rounds"], timer: "intervals", defaults: { work_sec: 20, rest_sec: 10, rounds: 8 }, score: "Reps du tour le plus faible" },
  { slug: "for_time", label: "For Time", desc: "Le plus vite possible, avec un time cap.", fields: ["cap"], timer: "stopwatch", defaults: { cap_sec: 900 }, score: "Temps" },
  { slug: "rft", label: "Rounds For Time", desc: "X tours le plus vite possible.", fields: ["rounds", "cap"], timer: "stopwatch", defaults: { rounds: 5, cap_sec: 1200 }, score: "Temps" },
  { slug: "chipper", label: "Chipper", desc: "Une longue liste à « grignoter » une seule fois, le plus vite possible.", fields: ["cap"], timer: "stopwatch", defaults: { cap_sec: 1800 }, score: "Temps" },
  { slug: "intervals", label: "Intervalles", desc: "Travail / repos répétés (fractionné, 30/30…).", fields: ["work", "rest", "rounds"], timer: "intervals", defaults: { work_sec: 30, rest_sec: 30, rounds: 10 }, score: "Distance / reps par tour" },
  { slug: "death_by", label: "Death by…", desc: "Minute 1 : 1 rep, minute 2 : 2 reps… jusqu'à l'échec.", fields: ["interval"], timer: "intervals", defaults: { interval_sec: 60 }, score: "Dernière minute réussie" },
  { slug: "ladder", label: "Échelle / Pyramide", desc: "Reps qui montent ou descendent (21-15-9, 1-2-3-4…).", fields: ["cap"], timer: "stopwatch", defaults: { cap_sec: 900 }, score: "Temps ou dernier palier" },
];

export const blockFormat = (slug: string | null | undefined) => BLOCK_FORMATS.find((f) => f.slug === slug) ?? BLOCK_FORMATS[0];

export function fmtSec(s: number | null | undefined): string {
  if (s == null) return "";
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return r ? `${m}:${String(r).padStart(2, "0")}` : `${m} min`;
}

/** Résumé lisible : "AMRAP 12 min", "EMOM 10 min (toutes les 1 min)", "Tabata 8 × 20 s / 10 s". */
export function blockSummary(b: {
  format: string;
  duration_sec?: number | null;
  interval_sec?: number | null;
  work_sec?: number | null;
  rest_sec?: number | null;
  rounds?: number | null;
  cap_sec?: number | null;
}): string {
  const f = blockFormat(b.format);
  const parts: string[] = [f.label];
  if (b.duration_sec) parts.push(fmtSec(b.duration_sec));
  if (b.format === "emom" && b.interval_sec && b.interval_sec !== 60) parts.push(`(toutes les ${fmtSec(b.interval_sec)})`);
  if (b.format === "death_by" && b.interval_sec && b.interval_sec !== 60) parts.push(`(toutes les ${fmtSec(b.interval_sec)})`);
  if ((b.format === "tabata" || b.format === "intervals") && b.work_sec)
    parts.push(`${b.rounds ?? 1} × ${b.work_sec} s${b.rest_sec ? ` / ${b.rest_sec} s` : ""}`);
  if ((b.format === "rft" || b.format === "superset") && b.rounds) parts.push(`${b.rounds} tours`);
  if (b.format === "superset" && b.rest_sec) parts.push(`récup ${fmtSec(b.rest_sec)}`);
  if (b.cap_sec) parts.push(`· cap ${fmtSec(b.cap_sec)}`);
  return parts.join(" ");
}

// ---------- 1RM de référence pour un exercice ----------
// Tests de la page Records reliés aux exercices du catalogue (par nom).
export const TEST_EXERCISE_NAMES: Record<string, string[]> = {
  "1rm_back_squat": ["back squat", "squat"],
  "1rm_front_squat": ["front squat"],
  "1rm_bench": ["développé couché", "bench press"],
  "1rm_deadlift": ["soulevé de terre", "deadlift"],
  "1rm_strict_press": ["développé militaire barre", "développé militaire", "strict press"],
  "1rm_push_press": ["push press"],
  "1rm_snatch": ["arraché", "snatch", "squat snatch"],
  "1rm_clean": ["épaulé", "squat clean", "clean"],
  "1rm_clean_jerk": ["épaulé-jeté (clean & jerk)", "épaulé-jeté", "clean & jerk"],
};

export interface RefMax {
  value: number;
  source: "test" | "estime";
  date: string;
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * 1RM de référence : le dernier test enregistré pour cet exercice,
 * sinon le meilleur 1RM estimé à partir des séries notées (12 dernières semaines).
 */
export function referenceMax(
  exerciseName: string | null | undefined,
  exerciseId: string | null | undefined,
  tests: { test_type: string; label: string | null; value: number; date: string }[],
  history: { exercise_id: string | null; date: string; set_logs: { reps: string; load: string; rpe?: string; done: boolean }[] | null }[]
): RefMax | null {
  if (!exerciseName && !exerciseId) return null;
  const name = norm(exerciseName ?? "");
  const matching = tests
    .filter((t) => {
      if (t.test_type === "custom") return !!t.label && norm(t.label) === name;
      return (TEST_EXERCISE_NAMES[t.test_type] ?? []).includes(name);
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  if (matching[0]) return { value: Number(matching[0].value), source: "test", date: matching[0].date };

  let best: RefMax | null = null;
  for (const h of history) {
    if (!exerciseId || h.exercise_id !== exerciseId) continue;
    for (const s of h.set_logs ?? []) {
      if (!s.done) continue;
      const e = estimate1RMFromSet(Number(s.load), Number(s.reps), s.rpe ? Number(s.rpe) : null);
      if (e && (!best || e > best.value)) best = { value: Math.round(e * 2) / 2, source: "estime", date: h.date };
    }
  }
  return best;
}

// ---------- Course : allures à partir de la VMA ----------
/** Vitesse (km/h) → allure "4:10 /km". */
export function paceText(kmh: number) {
  const s = 3600 / kmh;
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")} /km`;
}

/** Allure pour un % de VMA, + temps ou distance par répétition si "400 m" ou "30 s". */
export function vmaTarget(pct: number | null | undefined, vma: number | null | undefined, reps?: string | null) {
  if (!pct || !vma) return null;
  const kmh = (vma * pct) / 100;
  let extra: string | null = null;
  const r = (reps ?? "").toLowerCase().replace(",", ".");
  const m = r.match(/(\d+(?:\.\d+)?)\s*(km|m)\b/);
  const t = r.match(/(\d+)\s*(s|sec|min)\b/);
  if (m) {
    const meters = m[2] === "km" ? Number(m[1]) * 1000 : Number(m[1]);
    const sec = meters / (kmh / 3.6);
    extra = `${Math.floor(sec / 60) ? `${Math.floor(sec / 60)}'` : ""}${String(Math.round(sec % 60)).padStart(2, "0")}" par ${m[1]} ${m[2]}`;
  } else if (t) {
    const sec = Number(t[1]) * (t[2] === "min" ? 60 : 1);
    extra = `≈ ${Math.round((kmh / 3.6) * sec)} m en ${t[1]} ${t[2]}`;
  }
  return { kmh: Math.round(kmh * 10) / 10, pace: paceText(kmh), extra };
}

/** Repère un "% VMA" écrit dans un texte (description de bloc) : "30/30 à 100 % VMA". */
export function vmaFromText(text: string | null | undefined): number | null {
  const m = (text ?? "").match(/(\d{2,3})\s*%\s*(?:de\s*(?:la\s*)?)?VMA/i);
  return m ? Number(m[1]) : null;
}

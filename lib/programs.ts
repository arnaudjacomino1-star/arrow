// =====================================================================
// Modèles de séance, cycles (périodisation) et programmes clés en main
// =====================================================================
import { roundTo } from "./strength";

export interface ExJSON {
  name: string; // nom affiché (sert aussi à retrouver l'exercice du catalogue)
  exercise_id?: string | null;
  block?: number | null; // index du bloc dans la séance
  sets?: number | null;
  reps?: string | null;
  load?: string | null;
  rest_sec?: number | null;
  notes?: string | null;
  quality?: string | null;
  intensity_type?: string | null;
  intensity_value?: number | null;
  tempo?: string | null;
}
export interface BlockJSON {
  name?: string | null;
  format: string;
  duration_sec?: number | null;
  interval_sec?: number | null;
  work_sec?: number | null;
  rest_sec?: number | null;
  rounds?: number | null;
  cap_sec?: number | null;
  description?: string | null;
}
export interface SessionContent {
  title: string;
  sport?: string | null;
  duration_min?: number | null;
  notes?: string | null;
  blocks: BlockJSON[];
  exercises: ExJSON[];
}
export interface ProgramSession extends SessionContent {
  week: number; // 1, 2, 3…
  dow: number; // 0 = lundi … 6 = dimanche
}
export interface ProgramContent {
  sessions: ProgramSession[];
}

export const DOW = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

// ---------- Progression d'un cycle ----------
export interface Progression {
  pctStep: number; // + x % par semaine sur les exercices en % 1RM
  rpeStep: number; // + x RPE par semaine (max 10)
  kgStep: number; // + x kg par semaine sur les exercices en kg
  deload: boolean; // dernière semaine allégée
}

/** Applique la progression de la semaine `w` (1 = semaine de départ) à une séance. */
export function progress(c: SessionContent, w: number, weeks: number, p: Progression): SessionContent {
  const isDeload = p.deload && weeks >= 3 && w === weeks;
  const k = isDeload ? 0 : w - 1;
  return {
    ...c,
    title: isDeload ? `${c.title} (décharge)` : c.title,
    exercises: c.exercises.map((e) => {
      const n = { ...e };
      if (e.intensity_value != null) {
        const v = Number(e.intensity_value);
        if (e.intensity_type === "pct") n.intensity_value = isDeload ? Math.max(40, v - 15) : Math.min(100, v + k * p.pctStep);
        if (e.intensity_type === "rpe") n.intensity_value = isDeload ? Math.max(6, v - 2) : Math.min(10, v + k * p.rpeStep);
        if (e.intensity_type === "rir") n.intensity_value = isDeload ? v + 2 : Math.max(0, v - k * p.rpeStep);
        if (e.intensity_type === "kg") n.intensity_value = isDeload ? roundTo(v * 0.8) : v + k * p.kgStep;
      }
      if (isDeload && e.sets && e.sets > 2) n.sets = Math.max(2, Math.round(e.sets * 0.6));
      return n;
    }),
  };
}

// ---------- Échauffement automatique ----------
/** Montée en charge avant une charge de travail (barre de 20 kg, puis paliers). */
export function warmup(target: number | null | undefined, bar = 20): { kg: number; reps: number }[] {
  if (!target || target < bar + 15) return [];
  const steps: [number, number][] = target >= 140 ? [[0.4, 5], [0.55, 3], [0.7, 2], [0.8, 1], [0.9, 1]] : target >= 80 ? [[0.45, 5], [0.65, 3], [0.8, 2], [0.9, 1]] : [[0.5, 5], [0.7, 3], [0.85, 1]];
  const out: { kg: number; reps: number }[] = [{ kg: bar, reps: 10 }];
  for (const [pc, reps] of steps) {
    const kg = roundTo(target * pc);
    if (kg > out[out.length - 1].kg && kg < target) out.push({ kg, reps });
  }
  return out;
}

// ---------- Programmes Arrow clés en main ----------
export interface BuiltinProgram {
  slug: string;
  name: string;
  sport: string;
  level: string;
  weeks: number;
  perWeek: number;
  summary: string;
  build: () => ProgramContent;
}

const ex = (name: string, o: Partial<ExJSON> = {}): ExJSON => ({ name, ...o });
const pct = (name: string, sets: number, reps: string, v: number, o: Partial<ExJSON> = {}) =>
  ex(name, { sets, reps, intensity_type: "pct", intensity_value: v, rest_sec: 180, quality: "force", ...o });
const rpe = (name: string, sets: number, reps: string, v: number, o: Partial<ExJSON> = {}) =>
  ex(name, { sets, reps, intensity_type: "rpe", intensity_value: v, rest_sec: 90, quality: "hypertrophie", ...o });

// 5/3/1 : % du « training max » (90 % du 1RM) → converti en % du 1RM
function prog531(): ProgramContent {
  const waves = [
    { p: [65, 75, 85], r: ["5", "5", "5+"] },
    { p: [70, 80, 90], r: ["3", "3", "3+"] },
    { p: [75, 85, 95], r: ["5", "3", "1+"] },
    { p: [40, 50, 60], r: ["5", "5", "5"] },
  ];
  const days = [
    { dow: 0, lift: "Développé militaire barre", acc: [rpe("Tractions pronation", 5, "8", 8), rpe("Dips aux barres parallèles", 5, "10", 8)] },
    { dow: 1, lift: "Soulevé de terre", acc: [rpe("Fentes avant", 4, "10", 8), rpe("Gainage planche", 3, "45 s", 7, { quality: "isometrie", intensity_type: null, intensity_value: null })] },
    { dow: 3, lift: "Développé couché", acc: [rpe("Rowing barre buste penché", 5, "10", 8), rpe("Face pull", 4, "15", 8)] },
    { dow: 4, lift: "Back squat", acc: [rpe("Soulevé de terre roumain", 4, "10", 7), rpe("Hip thrust", 4, "10", 8)] },
  ];
  const sessions: ProgramSession[] = [];
  waves.forEach((wv, wi) =>
    days.forEach((d) =>
      sessions.push({
        week: wi + 1,
        dow: d.dow,
        title: `5/3/1 — ${d.lift}${wi === 3 ? " (décharge)" : ""}`,
        sport: "force-sbd",
        duration_min: 60,
        notes: wi === 3 ? "Semaine de décharge : charges légères, technique propre." : "Dernière série « + » : un maximum de reps propres (garde 1 rep en réserve).",
        blocks: [],
        exercises: [
          ...wv.p.map((p, i) => pct(d.lift, 1, wv.r[i], Math.round(p * 0.9 * 2) / 2, { notes: `Série ${i + 1}/3`, quality: i === 2 && wi < 3 ? "echec" : "force" })),
          ...(wi < 3 ? [pct(d.lift, 5, "10", Math.round(50 * 0.9), { quality: "hypertrophie", rest_sec: 90, notes: "Boring But Big" })] : []),
          ...d.acc,
        ],
      })
    )
  );
  return { sessions };
}

function progBeginner(): ProgramContent {
  const A = (w: number): SessionContent => ({
    title: "Full body A",
    sport: "musculation",
    duration_min: 60,
    blocks: [],
    exercises: [pct("Back squat", 3, "5", 70 + (w - 1) * 2.5), pct("Développé couché", 3, "5", 70 + (w - 1) * 2.5), rpe("Rowing barre buste penché", 3, "8", 7), ex("Gainage planche", { sets: 3, reps: "30 s", quality: "isometrie", rest_sec: 45 })],
  });
  const B = (w: number): SessionContent => ({
    title: "Full body B",
    sport: "musculation",
    duration_min: 60,
    blocks: [],
    exercises: [pct("Back squat", 3, "5", 70 + (w - 1) * 2.5), pct("Développé militaire barre", 3, "5", 70 + (w - 1) * 2.5), pct("Soulevé de terre", 1, "5", 75 + (w - 1) * 2.5), rpe("Tractions supination (chin-up)", 3, "max", 9, { quality: "echec" })],
  });
  const sessions: ProgramSession[] = [];
  for (let w = 1; w <= 6; w++) {
    const odd = w % 2 === 1;
    sessions.push({ week: w, dow: 0, ...(odd ? A(w) : B(w)) }, { week: w, dow: 2, ...(odd ? B(w) : A(w)) }, { week: w, dow: 4, ...(odd ? A(w) : B(w)) });
  }
  return { sessions };
}

function progPPL(): ProgramContent {
  const r = (w: number) => (w === 6 ? 6.5 : Math.min(9.5, 7 + (w - 1) * 0.5));
  const sessions: ProgramSession[] = [];
  for (let w = 1; w <= 6; w++) {
    const v = r(w);
    const days: [number, string, ExJSON[]][] = [
      [0, "Push", [rpe("Développé couché", 4, "8", v), rpe("Développé militaire barre", 3, "10", v), rpe("Écarté couché haltères", 3, "12", v), rpe("Dips aux barres parallèles", 3, "10", v)]],
      [1, "Pull", [rpe("Tractions pronation", 4, "8", v), rpe("Rowing barre buste penché", 4, "10", v), rpe("Face pull", 3, "15", v), rpe("Rowing haltère un bras", 3, "12", v)]],
      [3, "Legs", [rpe("Back squat", 4, "8", v), rpe("Soulevé de terre roumain", 3, "10", v), rpe("Squat bulgare", 3, "10", v), rpe("Hip thrust", 3, "12", v)]],
      [4, "Upper", [rpe("Développé couché haltères", 3, "10", v), rpe("Rowing T-bar", 3, "10", v), rpe("Pompes diamant", 2, "max", 10, { quality: "echec" })]],
      [5, "Lower", [rpe("Front squat", 3, "8", v), rpe("Fentes marchées haltères", 3, "12", v), rpe("Hip thrust", 3, "10", v)]],
    ];
    days.forEach(([dow, t, list]) => sessions.push({ week: w, dow, title: `${t}${w === 6 ? " (décharge)" : ""}`, sport: "musculation", duration_min: 70, blocks: [], exercises: w === 6 ? list.map((e) => ({ ...e, sets: 2 })) : list }));
  }
  return { sessions };
}

function progSmolovJr(): ProgramContent {
  const days: [number, number, string, number][] = [
    [0, 6, "6", 70],
    [2, 7, "5", 75],
    [4, 8, "4", 80],
    [5, 10, "3", 85],
  ];
  const sessions: ProgramSession[] = [];
  for (let w = 1; w <= 3; w++)
    days.forEach(([dow, sets, reps, p]) =>
      sessions.push({ week: w, dow, title: `Smolov Jr — ${sets} × ${reps}`, sport: "force-sbd", duration_min: 50, notes: "Programme très intense : sommeil et nutrition au top.", blocks: [], exercises: [pct("Back squat", sets, reps, p + (w - 1) * 2.5, { rest_sec: 150 })] })
    );
  return { sessions };
}

function progHyrox(): ProgramContent {
  const sessions: ProgramSession[] = [];
  for (let w = 1; w <= 8; w++) {
    const k = Math.min(w, 7);
    sessions.push({
      week: w,
      dow: 1,
      title: "Hyrox — Course fractionnée",
      sport: "hyrox",
      duration_min: 60,
      blocks: [{ name: "A", format: "intervals", work_sec: 240, rest_sec: 90, rounds: 4 + Math.floor(k / 2), description: "Efforts de 1 km à allure course Hyrox (≈ 85-90 % VMA)" }],
      exercises: [ex("Footing en endurance fondamentale", { reps: "15 min", quality: "aerobie", notes: "Échauffement" })],
    });
    sessions.push({
      week: w,
      dow: 3,
      title: "Hyrox — Stations force",
      sport: "hyrox",
      duration_min: 60,
      blocks: [{ name: "B", format: "emom", duration_sec: 600 + k * 60, interval_sec: 60, description: "Min impaires : 12-15 wall balls · Min paires : 15 cal rameur" }],
      exercises: [
        ex("Station 2 — Sled push 50 m", { sets: 4, reps: "25 m", quality: "puissance", rest_sec: 120 }),
        ex("Station 3 — Sled pull 50 m", { sets: 4, reps: "25 m", quality: "puissance", rest_sec: 120 }),
        ex("Fentes marchées haltères", { sets: 3, reps: "20 m", quality: "endurance_force", rest_sec: 60 }),
      ],
    });
    sessions.push({
      week: w,
      dow: 5,
      title: w % 4 === 0 ? "Hyrox — Simulation" : "Hyrox — Compromised running",
      sport: "hyrox",
      duration_min: 75,
      blocks: [
        w % 4 === 0
          ? { name: "SIM", format: "for_time", cap_sec: 5400, description: "Demi-simulation : 4 × (1 km course + 1 station) — SkiErg, sled push, sled pull, burpee broad jumps" }
          : { name: "C", format: "rft", rounds: 3 + Math.floor(k / 3), cap_sec: 2700, description: "1 km course + 1 station au choix (rameur 500 m / 40 wall balls / 40 m burpee broad jumps)" },
      ],
      exercises: [],
    });
  }
  return { sessions };
}

function progTennis(): ProgramContent {
  const sessions: ProgramSession[] = [];
  for (let w = 1; w <= 4; w++) {
    const taper = w === 4;
    sessions.push({
      week: w,
      dow: 1,
      title: `Tennis — Explosivité & appuis${taper ? " (affûtage)" : ""}`,
      sport: "tennis",
      duration_min: 50,
      blocks: [],
      exercises: [
        ex("Squat sauté", { sets: taper ? 3 : 4, reps: "5", quality: "pliometrie", rest_sec: 90 }),
        ex("Lancer de med ball rotation contre le mur", { sets: 4, reps: "6 / côté", quality: "explosivite", rest_sec: 90 }),
        ex("Lancer de med ball au-dessus de la tête (service)", { sets: 3, reps: "6", quality: "explosivite", rest_sec: 90 }),
        ex("Sprint 10-20 m départ arrêté", { sets: taper ? 4 : 6, reps: "10 m", quality: "vitesse", rest_sec: 90 }),
        ex("Rotation externe à l'élastique", { sets: 3, reps: "15", quality: "technique", rest_sec: 45, notes: "Prévention épaule" }),
      ],
    });
    sessions.push({
      week: w,
      dow: 3,
      title: `Tennis — Force & gainage${taper ? " (affûtage)" : ""}`,
      sport: "tennis",
      duration_min: 50,
      blocks: [],
      exercises: [
        pct("Squat bulgare", taper ? 2 : 3, "6", 0, { intensity_type: "rpe", intensity_value: taper ? 7 : 8, quality: "force", rest_sec: 120 }),
        rpe("Soulevé de terre roumain", taper ? 2 : 3, "8", taper ? 7 : 8, { quality: "force" }),
        ex("Gainage latéral", { sets: 3, reps: "30 s / côté", quality: "isometrie", rest_sec: 30 }),
        ex("Rotation thoracique open book", { sets: 2, reps: "10 / côté", quality: "mobilite" }),
      ],
    });
  }
  return { sessions };
}

function progCrossfit(): ProgramContent {
  const wods: BlockJSON[] = [
    { name: "WOD", format: "amrap", duration_sec: 720, description: "5 Pull-ups · 10 Push-ups · 15 Air squats (Cindy light)" },
    { name: "WOD", format: "for_time", cap_sec: 600, description: "21-15-9 : Thrusters 43/30 kg + Pull-ups" },
    { name: "WOD", format: "emom", duration_sec: 840, interval_sec: 60, description: "Min 1 : 12 Kettlebell swings · Min 2 : 10 Burpees" },
    { name: "WOD", format: "rft", rounds: 5, cap_sec: 1080, description: "400 m course · 15 Box jumps · 12 Toes to bar" },
    { name: "WOD", format: "tabata", work_sec: 20, rest_sec: 10, rounds: 8, description: "Tabata Air squat puis Tabata Push-ups (4 min chacun)" },
    { name: "WOD", format: "chipper", cap_sec: 1200, description: "50 Double unders · 40 Wall balls · 30 Kettlebell swings · 20 Box jumps · 10 Power cleans 60/40 kg" },
  ];
  const strength = ["Back squat", "Développé militaire barre", "Soulevé de terre", "Front squat"];
  const sessions: ProgramSession[] = [];
  let i = 0;
  for (let w = 1; w <= 4; w++)
    [0, 2, 4].forEach((dow, d) => {
      const lift = strength[(w + d) % strength.length];
      sessions.push({
        week: w,
        dow,
        title: `CrossFit — ${lift} + ${wods[i % wods.length].format.toUpperCase().replace("_", " ")}`,
        sport: "crossfit",
        duration_min: 60,
        blocks: [{ name: "A", format: "series" }, wods[i++ % wods.length]],
        exercises: [pct(lift, 5, w === 4 ? "2" : "3", 72 + (w - 1) * 4, { block: 0 })],
      });
    });
  return { sessions };
}

function prog10k(): ProgramContent {
  const sessions: ProgramSession[] = [];
  for (let w = 1; w <= 8; w++) {
    const taper = w === 8;
    sessions.push({ week: w, dow: 1, title: "Footing endurance", sport: "course", duration_min: taper ? 30 : 40 + w * 2, blocks: [], exercises: [ex("Footing en endurance fondamentale", { reps: `${taper ? 30 : 40 + w * 2} min`, quality: "aerobie", notes: "≈ 65-70 % VMA, on doit pouvoir parler" })] });
    sessions.push({
      week: w,
      dow: 3,
      title: w % 2 ? "Fractionné court (VMA)" : "Fractionné long (seuil)",
      sport: "course",
      duration_min: 50,
      blocks: [w % 2 ? { name: "VMA", format: "intervals", work_sec: 30, rest_sec: 30, rounds: taper ? 10 : 12 + w, description: "30/30 à 100 % VMA" } : { name: "Seuil", format: "intervals", work_sec: 300, rest_sec: 90, rounds: taper ? 2 : 3 + Math.floor(w / 3), description: "Efforts de 5 min à 85-90 % VMA" }],
      exercises: [ex("Footing en endurance fondamentale", { reps: "15 min", quality: "aerobie", notes: "Échauffement + 3 accélérations" })],
    });
    sessions.push({ week: w, dow: 6, title: taper ? "Sortie courte + lignes droites" : "Sortie longue", sport: "course", duration_min: taper ? 30 : 50 + w * 5, blocks: [], exercises: [ex("Footing en endurance fondamentale", { reps: `${taper ? 30 : 50 + w * 5} min`, quality: "aerobie" })] });
  }
  return { sessions };
}

export const BUILTIN_PROGRAMS: BuiltinProgram[] = [
  { slug: "debutant-full-body", name: "Force débutant — full body", sport: "musculation", level: "Débutant", weeks: 6, perWeek: 3, summary: "Les mouvements de base 3 fois par semaine, +2,5 % chaque semaine.", build: progBeginner },
  { slug: "531", name: "5/3/1 de Wendler", sport: "force-sbd", level: "Intermédiaire", weeks: 4, perWeek: 4, summary: "Le classique : vagues 5/3/1, dernière série « + », Boring But Big, décharge en semaine 4.", build: prog531 },
  { slug: "smolov-jr", name: "Smolov Jr — squat", sport: "force-sbd", level: "Confirmé", weeks: 3, perWeek: 4, summary: "Spécialisation squat très intense sur 3 semaines.", build: progSmolovJr },
  { slug: "hypertrophie-ppl", name: "Hypertrophie Push / Pull / Legs", sport: "musculation", level: "Intermédiaire", weeks: 6, perWeek: 5, summary: "Volume au RPE (7 → 9,5), décharge en semaine 6.", build: progPPL },
  { slug: "hyrox-8", name: "Prépa Hyrox — 8 semaines", sport: "hyrox", level: "Tous niveaux", weeks: 8, perWeek: 3, summary: "Course fractionnée, stations en EMOM, compromised running et simulations.", build: progHyrox },
  { slug: "crossfit-4", name: "CrossFit — 4 semaines de WODs", sport: "crossfit", level: "Intermédiaire", weeks: 4, perWeek: 3, summary: "Force + metcon : AMRAP, For Time, EMOM, Tabata, Chipper.", build: progCrossfit },
  { slug: "tennis-tournoi", name: "Tennis — prépa physique avant tournoi", sport: "tennis", level: "Tous niveaux", weeks: 4, perWeek: 2, summary: "Explosivité, appuis, prévention épaule, affûtage la dernière semaine.", build: progTennis },
  { slug: "course-10k", name: "Course — objectif 10 km", sport: "course", level: "Débutant / intermédiaire", weeks: 8, perWeek: 3, summary: "Endurance, VMA courte, seuil et sortie longue, affûtage final.", build: prog10k },
];

export const builtin = (slug: string) => BUILTIN_PROGRAMS.find((p) => p.slug === slug) ?? null;

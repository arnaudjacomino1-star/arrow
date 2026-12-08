// =====================================================================
// Générateur de séance : objectif + durée + matériel + niveau → séance
// construite à partir du catalogue d'exercices.
// =====================================================================
import { equipmentGroups } from "@/lib/constants";
import type { BlockJSON, ExJSON, SessionContent } from "@/lib/programs";

export interface CatEx {
  id: string;
  name: string;
  sports: string[];
  level: string;
  primary_muscles: string[];
  secondary_muscles?: string[];
  equipment: string[];
}

export const GOALS = [
  { slug: "force", label: "Force", desc: "Charges lourdes, peu de reps, longues récupérations." },
  { slug: "hypertrophie", label: "Muscle (hypertrophie)", desc: "Volume, 8-12 reps, proche de l'échec." },
  { slug: "puissance", label: "Explosivité", desc: "Sauts, lancers et mouvements rapides, puis force." },
  { slug: "circuit", label: "Endurance musculaire / circuit", desc: "Enchaînements, peu de repos, cardio." },
  { slug: "cardio", label: "Cardio / WOD", desc: "AMRAP ou EMOM au poids du corps et matériel léger." },
  { slug: "mobilite", label: "Mobilité", desc: "Séance douce d'amplitude et de souplesse." },
] as const;

export const FOCUS = [
  { slug: "full", label: "Corps entier" },
  { slug: "haut", label: "Haut du corps" },
  { slug: "bas", label: "Bas du corps" },
  { slug: "push", label: "Poussée (pecs, épaules, triceps)" },
  { slug: "pull", label: "Tirage (dos, biceps)" },
  { slug: "core", label: "Gainage / abdos" },
] as const;

export const DURATIONS = [20, 30, 45, 60, 75, 90];

const LEVEL_RANK: Record<string, number> = { debutant: 0, intermediaire: 1, confirme: 2, expert: 3 };

export interface GenOptions {
  goal: string;
  focus: string;
  duration: number;
  equipment: string[]; // groupes de matériel autorisés (pdc toujours permis)
  level: string;
  seed: number;
  /** qualités à privilégier (recommandations de la toile) */
  axis?: string | null;
}

// Mots qui désignent une séance complète, un test ou une routine (pas un exercice)
const NOT_AN_EXERCISE = /^(wod |station \d|test |routine |circuit |simulation|fractionné|séance|sortie |footing|tempo run|pyramide|côtes|allure|seuil|fartlek|hyrox \d|match|jeu |points |mini-match|record d'|le |la |les |l'|bonne ou)/i;
const STRETCH = /étirement|stretch|mobilit|respiration|routine|cars\)|posture|cat-camel|chien tête|cobra|thread|flow|open book|world's greatest|pigeon|papillon|grenouille|dislocations|wall slides|90\/90|shin box|jefferson|couch|squat profond tenu|hip flexor/i;
const MAIN = /^(back squat|front squat|squat (barre|safety|à la smith|haltères)|soulevé de terre|développé couché|développé militaire|développé incliné|rowing barre|rowing pendlay|tractions|hip thrust|presse à cuisses|squat bulgare|fentes)/i;
const COMPOUND = /squat|soulevé|deadlift|développé|press|traction|pull-up|chin-up|rowing|row\b|fente|lunge|presse|hip thrust|dips|pompes|thruster|clean|snatch|épaulé|arraché|jerk|step-up|good morning/i;
const EXPLOSIVE = /saut|jump|bond|plio|lancer|med ball|slam|clean|snatch|épaulé|arraché|swing|sprint|claquées|explosive|depth|haies|skater/i;
const CARDIO_OK = /burpee|jumping|mountain|corde|unders|squat sauté|air squat|kettlebell swing|wall ball|box jump|thruster|rameur|assault|skierg|bear crawl|fentes sautées|tuck|step|sit-up|v-ups|hollow|pompes|ring row|devil|snatch|clean/i;

/** Petit générateur pseudo-aléatoire reproductible (même seed = même séance). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Muscles visés pour chaque emplacement de la séance, selon le focus. */
const SLOTS: Record<string, string[][]> = {
  full: [["quadriceps"], ["ischios", "fessiers"], ["pectoraux"], ["dorsaux"], ["deltoides"], ["fessiers", "quadriceps"], ["dorsaux", "trapezes"], ["abdominaux", "obliques"]],
  haut: [["pectoraux"], ["dorsaux"], ["deltoides"], ["pectoraux"], ["dorsaux"], ["biceps"], ["triceps"], ["deltoides"]],
  bas: [["quadriceps"], ["ischios", "fessiers"], ["fessiers"], ["quadriceps"], ["ischios"], ["mollets"], ["adducteurs", "fessiers"], ["abdominaux"]],
  push: [["pectoraux"], ["deltoides"], ["pectoraux"], ["triceps"], ["deltoides"], ["triceps"], ["pectoraux"]],
  pull: [["dorsaux"], ["dorsaux"], ["trapezes", "deltoides"], ["biceps"], ["lombaires", "ischios"], ["biceps", "avant_bras"], ["dorsaux"]],
  core: [["abdominaux"], ["obliques"], ["lombaires"], ["abdominaux"], ["obliques"], ["abdominaux"]],
};

/** Qualité de la toile → muscles et types d'exercices à privilégier. */
const AXIS_PREF: Record<string, { goal: string; re: RegExp }> = {
  force: { goal: "force", re: COMPOUND },
  endurance: { goal: "cardio", re: CARDIO_OK },
  vitesse: { goal: "puissance", re: /sprint|agilit|échelle|réaction|navette|zig|chassés|départ/i },
  explosivite: { goal: "puissance", re: EXPLOSIVE },
  mobilite: { goal: "mobilite", re: /./ },
};

function allowed(ex: CatEx, o: GenOptions) {
  if (NOT_AN_EXERCISE.test(ex.name)) return false;
  if ((LEVEL_RANK[ex.level] ?? 9) > (LEVEL_RANK[o.level] ?? 1)) return false;
  const g = equipmentGroups(ex.equipment);
  // exercices sans matériel connu (disque, med ball…) : seulement si l'utilisateur coche « barre » (salle équipée)
  if (!g.length) return o.equipment.includes("barre");
  return g.every((x) => x === "pdc" || o.equipment.includes(x));
}

interface Pick { ex: CatEx; sets: number; reps: string; rest: number; quality: string; type?: string; value?: number; block?: number; notes?: string }

export function generateSession(catalogue: CatEx[], o: GenOptions): SessionContent & { warnings: string[] } {
  const rand = rng(o.seed);
  const warnings: string[] = [];
  let pool = catalogue.filter((e) => allowed(e, o));
  const goal = o.goal;
  const used = new Set<string>();
  const family = (n: string) => n.toLowerCase().split(/[\s(]/)[0];
  const usedFam = new Map<string, number>();

  const choose = (cands: CatEx[], prefer?: RegExp) => {
    let c = cands.filter((e) => !used.has(e.id) && (usedFam.get(family(e.name)) ?? 0) < 1);
    if (!c.length) c = cands.filter((e) => !used.has(e.id) && (usedFam.get(family(e.name)) ?? 0) < 2);
    if (prefer) {
      const p = c.filter((e) => prefer.test(e.name));
      if (p.length) c = p;
    }
    if (!c.length) return null;
    const e = c[Math.floor(rand() * c.length)];
    used.add(e.id);
    usedFam.set(family(e.name), (usedFam.get(family(e.name)) ?? 0) + 1);
    return e;
  };
  const byMuscle = (ms: string[], src = pool) => src.filter((e) => e.primary_muscles.some((m) => ms.includes(m)));

  const picks: Pick[] = [];
  const blocks: BlockJSON[] = [];
  const minutes = goal === "mobilite" ? o.duration : Math.max(15, o.duration - 10); // 10 min d'échauffement / retour au calme
  const timed = (n: string) => /gainage|^planche|hold|isométrie|carry|tenu|l-sit|suspension|plank/i.test(n);
  const repsFor = (n: string, r: string) => (timed(n) ? "30 s" : /traction|pull-up|chin-up|muscle-up|dips/i.test(n) ? "5-8" : /saut|jump|bond/i.test(n) && !/squat sauté|jumping/i.test(n) ? "8" : r);

  if (goal !== "mobilite") pool = pool.filter((e) => !STRETCH.test(e.name));
  if (goal === "mobilite") {
    pool = pool.filter((e) => e.sports.includes("mobilite") && !/routine/i.test(e.name));
    const n = Math.max(4, Math.min(12, Math.round(minutes / 3.5)));
    for (let i = 0; i < n; i++) {
      const e = choose(pool, STRETCH);
      if (e) picks.push({ ex: e, sets: 2, reps: "45 s", rest: 15, quality: "mobilite" });
    }
  } else if (goal === "cardio") {
    pool = pool.filter((e) => CARDIO_OK.test(e.name) && !e.sports.includes("tennis"));
    const amrapMin = Math.max(8, Math.min(30, Math.round(minutes * 0.6)));
    const emomMin = Math.max(6, Math.min(20, minutes - amrapMin - 4));
    blocks.push({ name: "A", format: "emom", duration_sec: emomMin * 60, interval_sec: 60, description: "Chaque minute, alterner les exercices du bloc." });
    blocks.push({ name: "B", format: "amrap", duration_sec: amrapMin * 60, description: "Maximum de tours dans le temps." });
    for (let i = 0; i < 3; i++) {
      const e = choose(pool);
      if (e) picks.push({ ex: e, sets: 1, reps: repsFor(e.name, ["12", "15", "10"][i]), rest: 0, quality: "resistance", block: 0 });
    }
    for (let i = 0; i < 4; i++) {
      const e = choose(pool);
      if (e) picks.push({ ex: e, sets: 1, reps: repsFor(e.name, ["10", "15", "20", "12"][i]), rest: 0, quality: "aerobie", block: 1 });
    }
  } else {
    const slots = SLOTS[o.focus] ?? SLOTS.full;
    const perEx = goal === "force" ? 11 : goal === "puissance" ? 9 : goal === "circuit" ? 4 : 7;
    let n = Math.max(3, Math.min(slots.length, Math.round(minutes / perEx)));
    if (goal === "circuit") n = Math.max(5, Math.min(8, n));
    pool = pool.filter((e) => !e.sports.every((s) => s === "tennis" || s === "course" || s === "mobilite"));
    // Force / muscle / explosivité : la partie « force » ne garde que des exercices de musculation
    const strengthPool = pool.filter(
      (e) =>
        e.sports.some((s) => s === "musculation" || s === "force-sbd" || s === "street-workout") &&
        !EXPLOSIVE.test(e.name) &&
        !/éducatif|emom|unders|renforcement|circuit|corde|burpee|bear crawl|mountain|jumping|thruster|wall ball|push jerk|jerk/i.test(e.name)
    );

    // Explosivité : 2 exercices explosifs en tête
    if (goal === "puissance") {
      const expl = pool.filter((e) => EXPLOSIVE.test(e.name) && !/test/i.test(e.name));
      for (let i = 0; i < 2; i++) {
        const e = choose(expl);
        if (e) picks.push({ ex: e, sets: 4, reps: /sprint|côte/i.test(e.name) ? "10-20 m" : "3-5", rest: 120, quality: /lancer|slam|med ball/i.test(e.name) ? "explosivite" : /saut|jump|bond|haies|depth/i.test(e.name) ? "pliometrie" : "puissance", notes: "Vitesse maximale, arrêter la série si ça ralentit." });
      }
      n = Math.max(2, n - 2);
    }
    for (let i = 0; i < n; i++) {
      const ms = slots[i % slots.length];
      const src = goal === "circuit" ? pool : strengthPool;
      const first = i < 2 && goal !== "circuit";
      const e = (first && goal !== "circuit" ? choose(byMuscle(ms, src), MAIN) : null) ?? choose(byMuscle(ms, src), first || goal === "force" ? COMPOUND : undefined) ?? choose(byMuscle(ms, src));
      if (!e) continue;
      const compound = COMPOUND.test(e.name);
      if (timed(e.name) && goal !== "circuit") {
        picks.push({ ex: e, sets: 3, reps: "30-45 s", rest: 60, quality: "isometrie" });
      } else if (goal === "force") {
        picks.push(compound && i < 3
          ? { ex: e, sets: 5, reps: "3-5", rest: 180, quality: "force", type: "rpe", value: 8 }
          : { ex: e, sets: 3, reps: "6-8", rest: 120, quality: "force", type: "rpe", value: 8 });
      } else if (goal === "hypertrophie" || goal === "puissance") {
        picks.push(compound
          ? { ex: e, sets: 4, reps: goal === "puissance" ? "4-6" : "8-10", rest: goal === "puissance" ? 150 : 90, quality: goal === "puissance" ? "force" : "hypertrophie", type: "rpe", value: 8 }
          : { ex: e, sets: 3, reps: "10-15", rest: 60, quality: "hypertrophie", type: "rir", value: 2 });
      } else {
        picks.push({ ex: e, sets: 1, reps: timed(e.name) ? "40 s" : repsFor(e.name, "15"), rest: 0, quality: "endurance_force", block: 0 });
      }
    }
    if (goal === "circuit") {
      const rounds = Math.max(2, Math.min(6, Math.round(minutes / (picks.length * 0.9 + 1.5))));
      blocks.push({ name: "A", format: "superset", rounds, rest_sec: 90, description: `${rounds} tours : enchaîner les exercices sans pause, 90 s de repos à la fin du tour.` });
    }
  }

  if (picks.length < 3) warnings.push("Peu d'exercices correspondent à ce matériel / niveau : coche plus de matériel ou change de focus.");

  const exercises: ExJSON[] = picks.map((p) => ({
    name: p.ex.name,
    exercise_id: p.ex.id,
    sets: p.sets,
    reps: p.reps,
    rest_sec: p.rest || null,
    quality: p.quality,
    intensity_type: p.type ?? null,
    intensity_value: p.value ?? null,
    block: p.block ?? null,
    notes: p.notes ?? null,
  }));

  const g = GOALS.find((x) => x.slug === goal)?.label ?? "Séance";
  const f = goal === "mobilite" || goal === "cardio" ? "" : ` · ${FOCUS.find((x) => x.slug === o.focus)?.label ?? ""}`;
  const sport = goal === "cardio" ? "crossfit" : goal === "mobilite" ? "mobilite" : goal === "puissance" ? "prepa-physique" : "musculation";
  return {
    title: `${g}${f}`,
    sport,
    duration_min: o.duration,
    notes:
      goal === "mobilite"
        ? "Respiration lente, aucun mouvement douloureux."
        : "Échauffement 8-10 min : cardio léger puis montée en charge progressive sur le premier exercice. Retour au calme 5 min.",
    blocks,
    exercises,
    warnings,
  };
}

/** Pour la toile : objectif conseillé quand une qualité est faible. */
export function goalForAxis(axis: string) {
  return AXIS_PREF[axis]?.goal ?? "hypertrophie";
}

/** Exercices du catalogue recommandés pour une qualité (toile). */
export function recommendFor(axis: string, catalogue: CatEx[], level: string, n = 6, seed = 1): CatEx[] {
  const pref = AXIS_PREF[axis];
  if (!pref) return [];
  const rand = rng(seed);
  const sportsFor: Record<string, string[]> = {
    force: ["force-sbd", "musculation"],
    endurance: ["cardio", "course", "hyrox", "crossfit"],
    vitesse: ["pps", "prepa-physique"],
    explosivite: ["pps", "prepa-physique", "halterophilie"],
    mobilite: ["mobilite"],
  };
  const cands = catalogue.filter(
    (e) =>
      (LEVEL_RANK[e.level] ?? 9) <= (LEVEL_RANK[level] ?? 1) &&
      e.sports.some((s) => sportsFor[axis].includes(s)) &&
      pref.re.test(e.name) &&
      !/^(wod |station \d|simulation)/i.test(e.name)
  );
  const out: CatEx[] = [];
  const pool = [...cands];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

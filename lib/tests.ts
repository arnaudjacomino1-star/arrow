// Types de records et de tests disponibles.
// kind : "kg" (charge), "time" (chrono), "num" (nombre : reps, cm, m, km/h…)

export type TestKind = "kg" | "time" | "num";

export interface TestType {
  slug: string;
  label: string;
  category: string;
  kind: TestKind;
  unit: string;
  higherIsBetter: boolean;
}

export const TEST_TYPES: TestType[] = [
  // Force
  { slug: "1rm_back_squat", label: "Back squat 1RM", category: "Force", kind: "kg", unit: "kg", higherIsBetter: true },
  { slug: "1rm_front_squat", label: "Front squat 1RM", category: "Force", kind: "kg", unit: "kg", higherIsBetter: true },
  { slug: "1rm_bench", label: "Développé couché 1RM", category: "Force", kind: "kg", unit: "kg", higherIsBetter: true },
  { slug: "1rm_deadlift", label: "Soulevé de terre 1RM", category: "Force", kind: "kg", unit: "kg", higherIsBetter: true },
  { slug: "1rm_strict_press", label: "Développé militaire 1RM", category: "Force", kind: "kg", unit: "kg", higherIsBetter: true },
  { slug: "1rm_push_press", label: "Push press 1RM", category: "Force", kind: "kg", unit: "kg", higherIsBetter: true },
  { slug: "sbd_total", label: "Total SBD", category: "Force", kind: "kg", unit: "kg", higherIsBetter: true },
  // Haltérophilie
  { slug: "1rm_snatch", label: "Arraché 1RM", category: "Haltérophilie", kind: "kg", unit: "kg", higherIsBetter: true },
  { slug: "1rm_clean", label: "Épaulé 1RM", category: "Haltérophilie", kind: "kg", unit: "kg", higherIsBetter: true },
  { slug: "1rm_clean_jerk", label: "Épaulé-jeté 1RM", category: "Haltérophilie", kind: "kg", unit: "kg", higherIsBetter: true },
  // Endurance
  { slug: "vma", label: "VMA", category: "Endurance", kind: "num", unit: "km/h", higherIsBetter: true },
  { slug: "cooper", label: "Test de Cooper (12 min)", category: "Endurance", kind: "num", unit: "m", higherIsBetter: true },
  { slug: "demi_cooper", label: "Demi-Cooper (6 min)", category: "Endurance", kind: "num", unit: "m", higherIsBetter: true },
  { slug: "run_5k", label: "5 km", category: "Endurance", kind: "time", unit: "", higherIsBetter: false },
  { slug: "run_10k", label: "10 km", category: "Endurance", kind: "time", unit: "", higherIsBetter: false },
  { slug: "run_half", label: "Semi-marathon", category: "Endurance", kind: "time", unit: "", higherIsBetter: false },
  { slug: "row_2000", label: "Rameur 2000 m", category: "Endurance", kind: "time", unit: "", higherIsBetter: false },
  { slug: "ski_1000", label: "SkiErg 1000 m", category: "Endurance", kind: "time", unit: "", higherIsBetter: false },
  // Hyrox
  { slug: "hyrox_total", label: "Hyrox — temps total", category: "Hyrox", kind: "time", unit: "", higherIsBetter: false },
  { slug: "hyrox_run_avg", label: "Hyrox — moyenne des 1 km", category: "Hyrox", kind: "time", unit: "", higherIsBetter: false },
  { slug: "hyrox_wallballs", label: "Hyrox — 100 wall balls", category: "Hyrox", kind: "time", unit: "", higherIsBetter: false },
  // CrossFit
  { slug: "cf_fran", label: "Fran", category: "CrossFit", kind: "time", unit: "", higherIsBetter: false },
  { slug: "cf_grace", label: "Grace", category: "CrossFit", kind: "time", unit: "", higherIsBetter: false },
  { slug: "cf_helen", label: "Helen", category: "CrossFit", kind: "time", unit: "", higherIsBetter: false },
  { slug: "cf_murph", label: "Murph", category: "CrossFit", kind: "time", unit: "", higherIsBetter: false },
  { slug: "cf_cindy", label: "Cindy (tours)", category: "CrossFit", kind: "num", unit: "tours", higherIsBetter: true },
  // Gym / poids du corps
  { slug: "max_pullups", label: "Tractions max", category: "Poids du corps", kind: "num", unit: "reps", higherIsBetter: true },
  { slug: "max_pushups", label: "Pompes max", category: "Poids du corps", kind: "num", unit: "reps", higherIsBetter: true },
  { slug: "max_dips", label: "Dips max", category: "Poids du corps", kind: "num", unit: "reps", higherIsBetter: true },
  { slug: "plank", label: "Gainage planche", category: "Poids du corps", kind: "time", unit: "", higherIsBetter: true },
  // Explosivité / vitesse
  { slug: "cmj", label: "Saut vertical (CMJ)", category: "Explosivité & vitesse", kind: "num", unit: "cm", higherIsBetter: true },
  { slug: "broad_jump", label: "Saut en longueur sans élan", category: "Explosivité & vitesse", kind: "num", unit: "cm", higherIsBetter: true },
  { slug: "sprint_10", label: "Sprint 10 m", category: "Explosivité & vitesse", kind: "num", unit: "s", higherIsBetter: false },
  { slug: "sprint_20", label: "Sprint 20 m", category: "Explosivité & vitesse", kind: "num", unit: "s", higherIsBetter: false },
  { slug: "t_test", label: "T-test agilité", category: "Explosivité & vitesse", kind: "num", unit: "s", higherIsBetter: false },
  // Mobilité
  { slug: "sit_reach", label: "Flexion avant assis (sit & reach)", category: "Mobilité & souplesse", kind: "num", unit: "cm", higherIsBetter: true },
  { slug: "knee_wall", label: "Cheville genou-mur", category: "Mobilité & souplesse", kind: "num", unit: "cm", higherIsBetter: true },
  { slug: "back_scratch", label: "Épaules mains dans le dos", category: "Mobilité & souplesse", kind: "num", unit: "cm", higherIsBetter: true },
  { slug: "overhead_squat_score", label: "Overhead squat (note 0-3)", category: "Mobilité & souplesse", kind: "num", unit: "/3", higherIsBetter: true },
  // Personnalisé
  { slug: "custom", label: "Autre test (à nommer)", category: "Autre", kind: "num", unit: "", higherIsBetter: true },
];

export const TEST_CATEGORIES = Array.from(new Set(TEST_TYPES.map((t) => t.category)));

export function testType(slug: string): TestType {
  return TEST_TYPES.find((t) => t.slug === slug) ?? TEST_TYPES[TEST_TYPES.length - 1];
}

/** "1:23:45", "21:30", "45" ou "45,5" → secondes ou nombre. */
export function parseTestValue(kind: TestKind, raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  if (!s) return null;
  if (kind === "time" && s.includes(":")) {
    const parts = s.split(":").map(Number);
    if (parts.some((p) => !Number.isFinite(p))) return null;
    return parts.reduce((acc, p) => acc * 60 + p, 0);
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function formatTestValue(t: TestType, v: number): string {
  if (t.kind === "time") {
    const total = Math.round(v);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const sec = total % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
  }
  const num = Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ",");
  return t.unit ? `${num} ${t.unit}` : num;
}

/** Estimation du 1RM (moyenne Epley + Brzycki), fiable jusqu'à ~10 reps. */
export function estimate1RM(load: number, reps: number): number | null {
  if (!(load > 0) || !(reps >= 1) || reps > 12) return null;
  if (reps === 1) return load;
  const epley = load * (1 + reps / 30);
  const brzycki = (load * 36) / (37 - reps);
  return (epley + brzycki) / 2;
}

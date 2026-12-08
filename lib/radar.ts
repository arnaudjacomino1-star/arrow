// =====================================================================
// Profil athlétique (radar) : 5 qualités notées de 0 à 100
// à partir des tests enregistrés (performance_tests).
// Barèmes indicatifs pour un adulte entraîné / non entraîné :
//   0   = niveau débutant / sédentaire
//   100 = très haut niveau amateur (proche élite)
// =====================================================================

import { testType } from "@/lib/tests";

export type Axis = "force" | "endurance" | "vitesse" | "explosivite" | "mobilite";
type Sex = "homme" | "femme";

export const AXES: { slug: Axis; label: string; short: string; color: string; hint: string }[] = [
  { slug: "force", label: "Force", short: "Force", color: "#ef4444", hint: "Charges maximales rapportées au poids du corps, tractions, pompes." },
  { slug: "endurance", label: "Endurance", short: "Endurance", color: "#22c55e", hint: "Capacité aérobie : VMA, Cooper, 5 km, rameur." },
  { slug: "vitesse", label: "Vitesse & agilité", short: "Vitesse", color: "#38bdf8", hint: "Sprints courts et changements de direction." },
  { slug: "explosivite", label: "Explosivité", short: "Explosivité", color: "#f97316", hint: "Sauts et mouvements olympiques rapportés au poids." },
  { slug: "mobilite", label: "Mobilité & souplesse", short: "Mobilité", color: "#a855f7", hint: "Chaîne postérieure, chevilles, épaules." },
];

interface Norm {
  test: string; // slug de performance_tests
  axis: Axis;
  /** valeur → score 0 et valeur → score 100, pour homme / femme */
  h: [number, number];
  f: [number, number];
  /** true : la valeur est divisée par le poids du corps (ratio) */
  perBw?: boolean;
  protocol: string;
}

export const NORMS: Norm[] = [
  // FORCE
  { test: "1rm_back_squat", axis: "force", perBw: true, h: [0.75, 2.5], f: [0.5, 2.0], protocol: "1RM ou estimation depuis tes séries (squat complet, cuisses sous la parallèle)." },
  { test: "1rm_deadlift", axis: "force", perBw: true, h: [1.0, 2.8], f: [0.75, 2.3], protocol: "1RM au soulevé de terre, dos neutre." },
  { test: "1rm_bench", axis: "force", perBw: true, h: [0.5, 1.75], f: [0.3, 1.15], protocol: "1RM au développé couché, barre touchant la poitrine." },
  { test: "max_pullups", axis: "force", h: [0, 22], f: [0, 14], protocol: "Tractions strictes, bras tendus en bas, menton au-dessus de la barre." },
  { test: "max_pushups", axis: "force", h: [5, 60], f: [0, 40], protocol: "Pompes continues, poitrine à un poing du sol, corps gainé." },
  // ENDURANCE
  { test: "vma", axis: "endurance", h: [11, 22], f: [9, 19], protocol: "Test VAMEVAL, Léger-Boucher ou demi-Cooper (VMA ≈ distance en m ÷ 100)." },
  { test: "cooper", axis: "endurance", h: [1800, 3500], f: [1500, 3000], protocol: "Courir la plus grande distance possible en 12 minutes sur piste." },
  { test: "demi_cooper", axis: "endurance", h: [1000, 2000], f: [850, 1700], protocol: "Courir la plus grande distance possible en 6 minutes." },
  { test: "run_5k", axis: "endurance", h: [1800, 900], f: [2100, 1020], protocol: "5 km sur route ou piste, à fond." },
  { test: "row_2000", axis: "endurance", h: [540, 375], f: [600, 420], protocol: "2000 m au rameur Concept2, damper 4 à 6." },
  // VITESSE
  { test: "sprint_10", axis: "vitesse", h: [2.2, 1.6], f: [2.4, 1.8], protocol: "Départ arrêté pieds décalés, chrono sur 10 m (meilleur de 3)." },
  { test: "sprint_20", axis: "vitesse", h: [3.6, 2.8], f: [4.0, 3.1], protocol: "Départ arrêté, chrono sur 20 m (meilleur de 3)." },
  { test: "t_test", axis: "vitesse", h: [12.5, 8.8], f: [13.5, 9.8], protocol: "T-test : sprint 9 m, pas chassés 4,5 m à gauche, 9 m à droite, retour, recul." },
  // EXPLOSIVITÉ
  { test: "cmj", axis: "explosivite", h: [25, 65], f: [18, 50], protocol: "Saut vertical avec contre-mouvement, mains sur les hanches (meilleur de 3)." },
  { test: "broad_jump", axis: "explosivite", h: [160, 300], f: [120, 245], protocol: "Saut en longueur pieds joints sans élan, mesure au talon arrière." },
  { test: "1rm_clean", axis: "explosivite", perBw: true, h: [0.6, 1.6], f: [0.4, 1.2], protocol: "1RM à l'épaulé (power ou squat clean)." },
  { test: "1rm_snatch", axis: "explosivite", perBw: true, h: [0.45, 1.3], f: [0.3, 1.0], protocol: "1RM à l'arraché." },
  // MOBILITÉ
  { test: "sit_reach", axis: "mobilite", h: [-15, 25], f: [-10, 30], protocol: "Assis jambes tendues, pieds contre une boîte : distance atteinte au-delà des orteils (négatif si avant)." },
  { test: "knee_wall", axis: "mobilite", h: [3, 15], f: [3, 15], protocol: "Genou contre le mur, talon au sol : distance orteil-mur maximale (moyenne des 2 chevilles)." },
  { test: "back_scratch", axis: "mobilite", h: [-20, 10], f: [-15, 15], protocol: "Une main par-dessus l'épaule, l'autre dans le dos : chevauchement des doigts (négatif si écart)." },
  { test: "overhead_squat_score", axis: "mobilite", h: [0, 3], f: [0, 3], protocol: "Squat bras tendus au-dessus de la tête, noté par le coach de 0 (impossible) à 3 (parfait)." },
];

export const NORM_TESTS = new Set(NORMS.map((n) => n.test));

export function levelOf(score: number) {
  if (score >= 75) return { label: "Très bon", cls: "text-emerald-400" };
  if (score >= 50) return { label: "Bon", cls: "text-sky-400" };
  if (score >= 25) return { label: "Moyen", cls: "text-amber-400" };
  return { label: "À développer", cls: "text-arrow-400" };
}

export interface TestValue {
  test_type: string;
  value: number;
  date: string;
  estimated?: boolean;
}

export interface ScoredTest {
  test: string;
  label: string;
  axis: Axis;
  value: number;
  date: string;
  estimated: boolean;
  ratio: number | null;
  score: number;
  prevScore: number | null;
}

export interface RadarResult {
  axes: { slug: Axis; score: number | null; prev: number | null; tests: ScoredTest[] }[];
  missing: Record<Axis, Norm[]>;
  usedDefaultSex: boolean;
  usedDefaultWeight: boolean;
}

function scoreOf(n: Norm, raw: number, sex: Sex, bw: number) {
  const v = n.perBw ? raw / bw : raw;
  const [lo, hi] = sex === "femme" ? n.f : n.h;
  const s = ((v - lo) / (hi - lo)) * 100;
  return { score: Math.round(Math.max(0, Math.min(100, s))), ratio: n.perBw ? Math.round(v * 100) / 100 : null };
}

/**
 * values : tous les résultats (triés ou non). Pour chaque test, on prend le dernier
 * résultat (score actuel) et l'avant-dernier (score précédent, pour la comparaison).
 * Pour les charges on garde le meilleur entre test réel et estimation récente.
 */
export function computeRadar(values: TestValue[], sexIn: string | null, weightIn: number | null): RadarResult {
  const sex: Sex = sexIn === "femme" ? "femme" : "homme";
  const bw = weightIn && weightIn > 30 ? weightIn : sex === "femme" ? 62 : 75;
  const byTest = new Map<string, TestValue[]>();
  for (const v of values) {
    if (!NORM_TESTS.has(v.test_type)) continue;
    const arr = byTest.get(v.test_type) ?? [];
    arr.push(v);
    byTest.set(v.test_type, arr);
  }

  const axes = AXES.map((a) => {
    const tests: ScoredTest[] = [];
    for (const n of NORMS.filter((x) => x.axis === a.slug)) {
      const arr = (byTest.get(n.test) ?? []).slice().sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
      if (!arr.length) continue;
      const real = arr.filter((x) => !x.estimated);
      const est = arr.filter((x) => x.estimated);
      let last = real[real.length - 1] ?? est[est.length - 1];
      // estimation plus récente et meilleure qu'un vieux test → on la prend
      const lastEst = est[est.length - 1];
      if (lastEst && last && !last.estimated && lastEst.date > last.date && lastEst.value > last.value) last = lastEst;
      const prev = real.filter((x) => x !== last && x.date <= last.date).pop() ?? null;
      const cur = scoreOf(n, Number(last.value), sex, bw);
      tests.push({
        test: n.test,
        label: testType(n.test).label,
        axis: a.slug,
        value: Number(last.value),
        date: last.date,
        estimated: !!last.estimated,
        ratio: cur.ratio,
        score: cur.score,
        prevScore: prev ? scoreOf(n, Number(prev.value), sex, bw).score : null,
      });
    }
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
    const score = avg(tests.map((t) => t.score));
    const prev = tests.some((t) => t.prevScore != null) ? avg(tests.map((t) => t.prevScore ?? t.score)) : null;
    return { slug: a.slug, score, prev, tests };
  });

  const missing = Object.fromEntries(
    AXES.map((a) => [a.slug, NORMS.filter((n) => n.axis === a.slug && !byTest.has(n.test))])
  ) as Record<Axis, Norm[]>;

  return {
    axes,
    missing,
    usedDefaultSex: sexIn !== "homme" && sexIn !== "femme",
    usedDefaultWeight: !(weightIn && weightIn > 30),
  };
}

export function protocolOf(test: string) {
  return NORMS.find((n) => n.test === test)?.protocol ?? "";
}

// ---------------------------------------------------------------------
// Travail effectué en séance : répartition par qualité (8 semaines)
// ---------------------------------------------------------------------
const QUALITY_AXIS: Record<string, Axis | null> = {
  force: "force", hypertrophie: "force", echec: "force",
  endurance_force: "endurance", resistance: "endurance", aerobie: "endurance",
  vitesse: "vitesse",
  puissance: "explosivite", explosivite: "explosivite", pliometrie: "explosivite",
  mobilite: "mobilite",
  technique: null, isometrie: null,
};
const SPORT_AXIS: Record<string, Axis> = { course: "endurance", cardio: "endurance", hyrox: "endurance", mobilite: "mobilite" };

/** Devine la qualité d'un exercice sans qualité renseignée, à partir de son nom. */
export function guessAxis(name: string, hasLoad: boolean): Axis | null {
  const n = name.toLowerCase();
  if (/sprint|accélération|acceleration|t-test|agilité|échelle|navette|réaction/.test(n)) return "vitesse";
  if (/saut|jump|bond|plio|lancer|med ball|arraché|épaulé|snatch|clean|jerk|kettlebell swing/.test(n)) return "explosivite";
  if (/étirement|stretch|mobilit|souplesse|yoga|open book|world's greatest|dislocation|90\/90/.test(n)) return "mobilite";
  if (/course|footing|run|rameur|row|vélo|bike|ski|corde à sauter|burpee|natation|fractionné|hyrox/.test(n)) return "endurance";
  if (hasLoad || /squat|soulevé|développé|tirage|traction|pompe|dips|presse|fente|curl|rowing|hip thrust/.test(n)) return "force";
  return null;
}

export interface WorkRow {
  quality: string | null;
  name: string;
  sets: number; // séries réalisées (ou prévues si non notées)
  hasLoad: boolean;
}

/** Répartition en % des séries de travail par qualité. */
export function workDistribution(rows: WorkRow[], sessionsWithoutExercises: { sport: string | null; duration_min: number | null }[]) {
  const totals: Record<Axis, number> = { force: 0, endurance: 0, vitesse: 0, explosivite: 0, mobilite: 0 };
  for (const r of rows) {
    const ax = r.quality && r.quality in QUALITY_AXIS ? QUALITY_AXIS[r.quality] : guessAxis(r.name, r.hasLoad);
    if (ax) totals[ax] += r.sets;
  }
  // séances sans exercice détaillé (footing, vélo…) : 1 « série » ≈ 5 min
  for (const s of sessionsWithoutExercises) {
    const ax = s.sport ? SPORT_AXIS[s.sport] : undefined;
    if (ax && s.duration_min) totals[ax] += Math.round(s.duration_min / 5);
  }
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  const pct = Object.fromEntries(AXES.map((a) => [a.slug, sum ? Math.round((totals[a.slug] / sum) * 100) : 0])) as Record<Axis, number>;
  return { totals, pct, sum };
}

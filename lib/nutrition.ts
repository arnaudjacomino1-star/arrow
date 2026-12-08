import type { NutritionProfile, Profile } from "@/lib/types";

const ACTIVITY_FACTOR: Record<NutritionProfile["activity_level"], number> = {
  sedentaire: 1.2,
  leger: 1.375,
  modere: 1.55,
  eleve: 1.725,
  tres_eleve: 1.9,
};

export const ACTIVITY_LABELS: Record<NutritionProfile["activity_level"], string> = {
  sedentaire: "Sédentaire (peu ou pas de sport)",
  leger: "Léger (1-2 séances / semaine)",
  modere: "Modéré (3-4 séances / semaine)",
  eleve: "Élevé (5-6 séances / semaine)",
  tres_eleve: "Très élevé (bi-quotidien / travail physique)",
};

export const GOAL_LABELS: Record<NutritionProfile["goal"], string> = {
  perte: "Perte de poids",
  maintien: "Maintien",
  prise: "Prise de masse",
};

export const MORPHO_LABELS: Record<NutritionProfile["morphology"], string> = {
  ectomorphe: "Ectomorphe (fin, prend peu de poids)",
  mesomorphe: "Mésomorphe (athlétique)",
  endomorphe: "Endomorphe (stocke facilement)",
};

export const SPORT_TYPE_LABELS: Record<NutritionProfile["sport_type"], string> = {
  force: "Force / musculation",
  endurance: "Endurance",
  mixte: "Mixte (CrossFit, Hyrox, sports collectifs…)",
};

export interface Targets {
  bmr: number;
  tdee: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function ageFrom(birthDate: string | null | undefined): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

/**
 * Estimation des besoins (formule de Mifflin-St Jeor) puis ajustement selon
 * l'objectif, la morphologie et le type de sport. Ce sont des repères de départ,
 * à ajuster selon l'évolution du poids sur 2-3 semaines.
 */
export function computeTargets(
  profile: Pick<Profile, "sex" | "birth_date" | "height_cm">,
  np: NutritionProfile,
  weightKg: number | null
): Targets | null {
  const age = ageFrom(profile.birth_date);
  if (!weightKg || !profile.height_cm || !profile.sex || age == null) return null;

  const bmr = 10 * weightKg + 6.25 * Number(profile.height_cm) - 5 * age + (profile.sex === "homme" ? 5 : -161);
  const tdee = bmr * ACTIVITY_FACTOR[np.activity_level];

  let kcal = tdee;
  if (np.goal === "perte") kcal *= 0.85;
  if (np.goal === "prise") kcal *= 1.1;
  if (np.morphology === "ectomorphe") kcal *= 1.05;
  if (np.morphology === "endomorphe") kcal *= 0.95;
  if (np.custom_kcal) kcal = np.custom_kcal;

  // Protéines (g/kg)
  let proteinPerKg = { force: 2.0, endurance: 1.6, mixte: 1.8 }[np.sport_type];
  if (np.goal === "perte") proteinPerKg += 0.3;
  const protein = proteinPerKg * weightKg;

  // Lipides (g/kg), minimum 20 % des calories
  let fatPerKg = np.goal === "perte" ? 0.9 : 1.0;
  if (np.morphology === "endomorphe") fatPerKg += 0.1;
  if (np.morphology === "ectomorphe") fatPerKg -= 0.1;
  const fat = Math.max(fatPerKg * weightKg, (kcal * 0.2) / 9);

  // Glucides = le reste
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    kcal: Math.round(kcal),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
  };
}

/**
 * Ajustement selon l'entraînement du jour (« glucides périodisés ») :
 * jour d'entraînement = + énergie (surtout en glucides) selon durée × RPE,
 * jour de repos = un peu moins de glucides.
 */
export function dayAdjust(t: Targets | null, sessions: { duration_min: number | null; rpe: number | null; status: string }[]) {
  if (!t) return null;
  const list = sessions.filter((s) => s.status !== "annulee");
  if (!list.length) {
    const cut = Math.round(t.carbs * 0.15);
    return { kind: "repos" as const, targets: { ...t, carbs: t.carbs - cut, kcal: t.kcal - cut * 4 }, delta: -cut * 4, minutes: 0 };
  }
  const minutes = list.reduce((a, s) => a + (s.duration_min ?? 60), 0);
  const effort = list.reduce((a, s) => a + (s.duration_min ?? 60) * (s.rpe ?? 6), 0);
  const extra = Math.min(900, Math.round(effort * 0.6)); // ≈ 250 kcal pour 1 h à RPE 7
  const extraCarbs = Math.round(extra / 4);
  return { kind: "entrainement" as const, targets: { ...t, carbs: t.carbs + extraCarbs, kcal: t.kcal + extraCarbs * 4 }, delta: extraCarbs * 4, minutes };
}

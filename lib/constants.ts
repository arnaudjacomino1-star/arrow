// Listes de référence de l'application. Pour ajouter un sport, un niveau ou un muscle,
// c'est ici que ça se passe.

export const SPORTS = [
  { slug: "musculation", label: "Musculation" },
  { slug: "crossfit", label: "CrossFit" },
  { slug: "hyrox", label: "Hyrox" },
  { slug: "prepa-physique", label: "Prépa physique" },
  { slug: "course", label: "Course à pied" },
  { slug: "cardio", label: "Cardio" },
  { slug: "street-workout", label: "Street workout / Calisthénie" },
  { slug: "mobilite", label: "Mobilité" },
  { slug: "force-sbd", label: "Force (SBD)" },
  { slug: "halterophilie", label: "Haltérophilie" },
  { slug: "ppg", label: "PPG" },
  { slug: "pps", label: "PPS" },
  { slug: "tennis", label: "Tennis" },
] as const;

export const GENERAL_LEVELS = [
  { slug: "debutant", label: "Débutant", color: "#22c55e" },
  { slug: "intermediaire", label: "Intermédiaire", color: "#eab308" },
  { slug: "confirme", label: "Confirmé", color: "#f97316" },
  { slug: "expert", label: "Expert", color: "#ef4444" },
] as const;

// Galaxie Tennis (FFT) — du plus jeune au plus avancé
export const TENNIS_LEVELS = [
  { slug: "galaxie_blanc", label: "Galaxie blanc", color: "#f8fafc" },
  { slug: "galaxie_violet", label: "Galaxie violet", color: "#a855f7" },
  { slug: "galaxie_rouge", label: "Galaxie rouge", color: "#ef4444" },
  { slug: "galaxie_orange", label: "Galaxie orange", color: "#f97316" },
  { slug: "galaxie_vert", label: "Galaxie vert", color: "#22c55e" },
] as const;

// Tennis adulte (les couleurs Galaxie sont réservées aux jeunes)
export const TENNIS_ADULT_LEVELS = [
  { slug: "tennis_adulte_debutant", label: "Adulte débutant", color: "#93c5fd" },
  { slug: "tennis_adulte_intermediaire", label: "Adulte intermédiaire", color: "#3b82f6" },
  { slug: "tennis_adulte_competition", label: "Adulte compétition", color: "#1d4ed8" },
] as const;

export const ALL_LEVELS = [...GENERAL_LEVELS, ...TENNIS_LEVELS, ...TENNIS_ADULT_LEVELS];

export const MUSCLES = [
  { slug: "pectoraux", label: "Pectoraux" },
  { slug: "deltoides", label: "Épaules (deltoïdes)" },
  { slug: "biceps", label: "Biceps" },
  { slug: "triceps", label: "Triceps" },
  { slug: "avant_bras", label: "Avant-bras" },
  { slug: "abdominaux", label: "Abdominaux" },
  { slug: "obliques", label: "Obliques" },
  { slug: "trapezes", label: "Trapèzes" },
  { slug: "dorsaux", label: "Dorsaux" },
  { slug: "lombaires", label: "Lombaires" },
  { slug: "fessiers", label: "Fessiers" },
  { slug: "quadriceps", label: "Quadriceps" },
  { slug: "ischios", label: "Ischio-jambiers" },
  { slug: "adducteurs", label: "Adducteurs" },
  { slug: "mollets", label: "Mollets" },
] as const;

export const MEALS = [
  { slug: "petit_dejeuner", label: "Petit-déjeuner" },
  { slug: "dejeuner", label: "Déjeuner" },
  { slug: "collation", label: "Collation" },
  { slug: "diner", label: "Dîner" },
] as const;

export const SESSION_STATUS = [
  { slug: "prevue", label: "Prévue", color: "#8b5cf6" },
  { slug: "faite", label: "Faite", color: "#22c55e" },
  { slug: "annulee", label: "Annulée", color: "#6b7280" },
] as const;

export function sportLabel(slug: string | null | undefined) {
  return SPORTS.find((s) => s.slug === slug)?.label ?? slug ?? "";
}
export function levelInfo(slug: string | null | undefined) {
  return ALL_LEVELS.find((l) => l.slug === slug) ?? { slug: slug ?? "", label: slug ?? "", color: "#a78bfa" };
}
export function muscleLabel(slug: string) {
  return MUSCLES.find((m) => m.slug === slug)?.label ?? slug;
}
export function mealLabel(slug: string) {
  return MEALS.find((m) => m.slug === slug)?.label ?? slug;
}
export function statusInfo(slug: string) {
  return SESSION_STATUS.find((s) => s.slug === slug) ?? SESSION_STATUS[0];
}

export const ATTENDANCE_STATUS = [
  { slug: "present", label: "Présent", color: "#22c55e" },
  { slug: "retard", label: "Retard", color: "#eab308" },
  { slug: "excuse", label: "Excusé", color: "#8b5cf6" },
  { slug: "absent", label: "Absent", color: "#ef4444" },
] as const;

// Charge d'entraînement (ACWR), forme du matin et blessures.
import { addDays } from "./utils";

type S = { date: string; status: string; rpe: number | null; duration_min: number | null };

export const sessionLoad = (s: S) => (s.status === "faite" && s.rpe && s.duration_min ? s.rpe * s.duration_min : 0);

/**
 * ACWR (rapport charge aiguë / chronique) : charge des 7 derniers jours
 * divisée par la moyenne hebdomadaire des 28 derniers jours.
 */
export function acwr(sessions: S[], today: string) {
  const sum = (from: string) => sessions.filter((s) => s.date > from && s.date <= today).reduce((a, s) => a + sessionLoad(s), 0);
  const acute = sum(addDays(today, -7));
  const chronic = sum(addDays(today, -28)) / 4;
  const ratio = chronic > 0 ? acute / chronic : null;
  return { acute, chronic: Math.round(chronic), ratio: ratio != null ? Math.round(ratio * 100) / 100 : null, zone: acwrZone(ratio) };
}

export function acwrZone(r: number | null) {
  if (r == null) return { label: "Pas assez de données", color: "#71717a", tip: "Note le RPE et la durée de tes séances faites pendant 4 semaines." };
  if (r < 0.8) return { label: "Sous-charge", color: "#3b82f6", tip: "Tu t'entraînes moins que d'habitude : la forme peut baisser." };
  if (r <= 1.3) return { label: "Zone optimale", color: "#22c55e", tip: "Progression maîtrisée, risque de blessure faible." };
  if (r <= 1.5) return { label: "Attention", color: "#f59e0b", tip: "La charge monte vite : surveille fatigue et douleurs." };
  return { label: "Danger", color: "#ef4444", tip: "Pic de charge : risque de blessure élevé, allège les prochains jours." };
}

/** Charge par semaine (8 dernières), lundi → dimanche. */
export function weeklyLoads(sessions: S[], today: string, n = 8) {
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const monday = addDays(today, -dow);
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(monday, -7 * (n - 1 - i));
    const end = addDays(start, 6);
    const list = sessions.filter((s) => s.date >= start && s.date <= end);
    return { start, load: list.reduce((a, s) => a + sessionLoad(s), 0), count: list.filter((s) => s.status === "faite").length };
  });
}

// ---------- Forme du matin ----------
export const WELLNESS_ITEMS = [
  { key: "sleep", label: "Sommeil", low: "Très mauvais", high: "Excellent" },
  { key: "energy", label: "Énergie", low: "Épuisé", high: "En pleine forme" },
  { key: "soreness", label: "Courbatures", low: "Très fortes", high: "Aucune" },
  { key: "stress", label: "Stress", low: "Très stressé", high: "Zen" },
  { key: "mood", label: "Humeur / motivation", low: "Au plus bas", high: "Au top" },
] as const;

export type Wellness = { date: string; sleep: number | null; energy: number | null; soreness: number | null; stress: number | null; mood: number | null; pain?: string | null; note?: string | null };

/** Score de forme en % (100 = tout à 5). */
export function wellnessScore(w: Partial<Wellness> | null | undefined): number | null {
  if (!w) return null;
  const v = [w.sleep, w.energy, w.soreness, w.stress, w.mood].filter((x): x is number => x != null);
  if (!v.length) return null;
  return Math.round(((v.reduce((a, b) => a + b, 0) / v.length - 1) / 4) * 100);
}

export function wellnessColor(score: number | null) {
  if (score == null) return { color: "#71717a", label: "Non rempli" };
  if (score < 45) return { color: "#ef4444", label: "Dans le rouge" };
  if (score < 65) return { color: "#f59e0b", label: "Moyen" };
  return { color: "#22c55e", label: "En forme" };
}

// ---------- Blessures ----------
export const INJURY_ZONES = [
  { slug: "cou", label: "Cou / nuque", map: "trapezes" },
  { slug: "epaule", label: "Épaule", map: "deltoides" },
  { slug: "coude", label: "Coude", map: "avant_bras" },
  { slug: "poignet", label: "Poignet / main", map: "avant_bras" },
  { slug: "pectoraux", label: "Pectoraux", map: "pectoraux" },
  { slug: "dos_haut", label: "Haut du dos", map: "dorsaux" },
  { slug: "lombaires", label: "Lombaires", map: "lombaires" },
  { slug: "abdos", label: "Abdominaux / obliques", map: "abdominaux" },
  { slug: "hanche", label: "Hanche", map: "fessiers" },
  { slug: "adducteurs", label: "Adducteurs / pubalgie", map: "adducteurs" },
  { slug: "ischios", label: "Ischio-jambiers", map: "ischios" },
  { slug: "quadriceps", label: "Quadriceps", map: "quadriceps" },
  { slug: "genou", label: "Genou", map: "quadriceps" },
  { slug: "mollet", label: "Mollet / tendon d'Achille", map: "mollets" },
  { slug: "cheville", label: "Cheville / pied", map: "mollets" },
] as const;

export const INJURY_KINDS = ["Douleur / gêne", "Contracture", "Élongation / déchirure", "Tendinopathie", "Entorse", "Luxation", "Contusion", "Fracture", "Opération", "Autre"];

export const INJURY_STATUS = [
  { slug: "active", label: "En cours", color: "#ef4444" },
  { slug: "reprise", label: "En reprise", color: "#f59e0b" },
  { slug: "guerie", label: "Guérie", color: "#22c55e" },
] as const;

export const zoneInfo = (slug: string) => INJURY_ZONES.find((z) => z.slug === slug);
export const statusOf = (slug: string) => INJURY_STATUS.find((s) => s.slug === slug) ?? INJURY_STATUS[0];

/** Étapes de reprise classiques (retour progressif). */
export const RETURN_STEPS = [
  "Repos relatif, soins, douleur < 3/10 au quotidien",
  "Mobilité et renforcement léger sans douleur",
  "Renforcement progressif + cardio sans impact",
  "Gestes du sport à intensité réduite",
  "Entraînement complet sans restriction",
  "Retour à la compétition",
];

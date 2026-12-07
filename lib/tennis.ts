// Classements FFT (du non classé à la 1re série) et surfaces.
export const FFT_RANKINGS = ["NC", "40", "30/5", "30/4", "30/3", "30/2", "30/1", "30", "15/5", "15/4", "15/3", "15/2", "15/1", "15", "5/6", "4/6", "3/6", "2/6", "1/6", "0", "-2/6", "-4/6", "-15", "-30", "Top 100", "Top 60", "1re série"];
export const rankIndex = (r: string | null | undefined) => (r ? FFT_RANKINGS.indexOf(r.trim()) : -1);

export const SURFACES = [
  { slug: "dur", label: "Dur" },
  { slug: "terre", label: "Terre battue" },
  { slug: "indoor", label: "Indoor (moquette / résine)" },
  { slug: "gazon", label: "Gazon / synthétique" },
];
export const surfaceLabel = (s: string | null | undefined) => SURFACES.find((x) => x.slug === s)?.label ?? s ?? "—";

export const ROUNDS = ["Poule", "1er tour", "2e tour", "3e tour", "1/16", "1/8", "1/4", "1/2", "Finale", "Championnat par équipes", "Amical"];

export const MATCH_STATS = [
  { key: "aces", label: "Aces" },
  { key: "df", label: "Doubles fautes" },
  { key: "first_pct", label: "% 1re balle" },
  { key: "winners", label: "Coups gagnants" },
  { key: "ue", label: "Fautes directes" },
  { key: "bp_saved", label: "Balles de break sauvées" },
] as const;

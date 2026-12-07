// Hyrox : 8 × (1 km course + 1 station). Temps de référence (Open, ≈ 1h25) pour répartir un objectif.
export const HYROX_SEGMENTS = [
  { key: "run1", label: "Run 1", ref: 285, run: true },
  { key: "ski", label: "SkiErg 1000 m", ref: 285 },
  { key: "run2", label: "Run 2", ref: 300, run: true },
  { key: "push", label: "Sled push 50 m", ref: 210 },
  { key: "run3", label: "Run 3", ref: 315, run: true },
  { key: "pull", label: "Sled pull 50 m", ref: 300 },
  { key: "run4", label: "Run 4", ref: 315, run: true },
  { key: "bbj", label: "Burpee broad jumps 80 m", ref: 300 },
  { key: "run5", label: "Run 5", ref: 315, run: true },
  { key: "row", label: "Rameur 1000 m", ref: 285 },
  { key: "run6", label: "Run 6", ref: 315, run: true },
  { key: "farmers", label: "Farmers carry 200 m", ref: 120 },
  { key: "run7", label: "Run 7", ref: 320, run: true },
  { key: "lunges", label: "Sandbag lunges 100 m", ref: 270 },
  { key: "run8", label: "Run 8", ref: 330, run: true },
  { key: "wallballs", label: "Wall balls 100", ref: 360 },
  { key: "roxzone", label: "Roxzone (transitions)", ref: 360 },
] as const;

export const HYROX_CATEGORIES = [
  { slug: "open", label: "Open" },
  { slug: "pro", label: "Pro" },
  { slug: "doubles", label: "Doubles" },
  { slug: "relay", label: "Relais" },
];

export const HYROX_REF_TOTAL = HYROX_SEGMENTS.reduce((a, s) => a + s.ref, 0);

/** Temps cible par segment pour un objectif total (répartition de référence). */
export function targetSplits(totalSec: number) {
  return Object.fromEntries(HYROX_SEGMENTS.map((s) => [s.key, Math.round((s.ref / HYROX_REF_TOTAL) * totalSec)])) as Record<string, number>;
}

export function hms(sec: number | null | undefined) {
  if (sec == null || !Number.isFinite(sec)) return "—";
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}

/** "4:45" → 285 s, "1:25:00" → 5100 s. */
export function parseTime(raw: string | null | undefined): number | null {
  const t = (raw ?? "").trim();
  if (!t) return null;
  const p = t.split(":").map(Number);
  if (p.some((x) => !Number.isFinite(x))) return null;
  return p.reduce((a, x) => a * 60 + x, 0);
}

export const METRICS = [
  { slug: "seances", label: "Nombre de séances faites", unit: "séances", auto: true },
  { slug: "minutes", label: "Minutes d'entraînement", unit: "min", auto: true },
  { slug: "charge", label: "Charge d'entraînement (durée × RPE)", unit: "UA", auto: true },
  { slug: "manuel", label: "À saisir soi-même (km, burpees, tractions…)", unit: "", auto: false },
] as const;

export const metricInfo = (slug: string) => METRICS.find((m) => m.slug === slug) ?? METRICS[0];

export interface Challenge {
  id: string;
  owner_id: string;
  title: string;
  metric: string;
  unit: string | null;
  target: number | null;
  start_date: string;
  end_date: string;
  invite_code: string;
}

export const unitOf = (c: Pick<Challenge, "metric" | "unit">) => (c.metric === "manuel" ? c.unit || "" : metricInfo(c.metric).unit);

export const fmtNum = (n: number) => (Math.round(n * 10) / 10).toLocaleString("fr-FR");

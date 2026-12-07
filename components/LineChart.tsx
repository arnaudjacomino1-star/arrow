import { formatDate } from "@/lib/utils";

/** Petit graphique en ligne, rendu côté serveur (aucune librairie). */
export function LineChart({
  points,
  unit = "",
  color = "#ef4444",
  decimals = 1,
  height = 200,
}: {
  points: { date: string; value: number }[];
  unit?: string;
  color?: string;
  decimals?: number;
  height?: number;
}) {
  if (points.length < 2) {
    return <p className="py-10 text-center text-sm text-zinc-500">Ajoute au moins 2 mesures pour voir la courbe.</p>;
  }
  const W = 600;
  const H = height;
  const pad = { l: 44, r: 16, t: 16, b: 28 };
  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.1;
  max += span * 0.1;

  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
  const area = `${pad.l},${H - pad.b} ${line} ${x(points.length - 1)},${H - pad.b}`;
  const ticks = [0, 0.5, 1].map((t) => min + t * (max - min));
  const gid = `g${color.replace("#", "")}`;
  const labelEvery = Math.ceil(points.length / 6);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#35215e" strokeDasharray="3 4" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#a1a1aa">
            {t.toFixed(decimals)}
          </text>
        </g>
      ))}
      <polygon points={area} fill={`url(#${gid})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={p.date + i}>
          <circle cx={x(i)} cy={y(p.value)} r="3.5" fill="#0b0614" stroke={color} strokeWidth="2">
            <title>{`${formatDate(p.date)} : ${p.value.toFixed(decimals)} ${unit}`}</title>
          </circle>
          {(i % labelEvery === 0 || i === points.length - 1) && (
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#a1a1aa">
              {formatDate(p.date)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export interface RadarSeries {
  values: (number | null)[]; // 0-100, null = pas de donnée
  color: string;
  label: string;
  dashed?: boolean;
  fill?: boolean;
}

/** Graphique en toile d'araignée (SVG, rendu serveur). */
export function RadarChart({ labels, series, colors, valueLabels }: { labels: string[]; series: RadarSeries[]; colors?: string[]; valueLabels?: string[] }) {
  const n = labels.length;
  const W = 470;
  const H = 350;
  const c = W / 2; // centre x
  const cy = 182; // centre y
  const R = 125;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, r: number) => [c + Math.cos(angle(i)) * r, cy + Math.sin(angle(i)) * r] as const;
  const poly = (vals: (number | null)[]) => vals.map((v, i) => pt(i, ((v ?? 0) / 100) * R).join(",")).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-lg" role="img" aria-label="Profil athlétique en toile d'araignée">
      {/* toile */}
      {[25, 50, 75, 100].map((lvl) => (
        <polygon key={lvl} points={labels.map((_, i) => pt(i, (lvl / 100) * R).join(",")).join(" ")} fill={lvl === 100 ? "rgba(255,255,255,0.03)" : "none"} stroke="rgba(255,255,255,0.14)" strokeWidth={1} />
      ))}
      {labels.map((_, i) => {
        const [x, y] = pt(i, R);
        return <line key={i} x1={c} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,0.14)" />;
      })}
      {[25, 50, 75].map((lvl) => (
        <text key={lvl} x={c + 3} y={cy - (lvl / 100) * R - 2} fontSize={8} fill="#71717a">{lvl}</text>
      ))}

      {/* séries */}
      {series.map((s, k) => (
        <g key={k}>
          <polygon
            points={poly(s.values)}
            fill={s.fill ? s.color : "none"}
            fillOpacity={s.fill ? 0.25 : 0}
            stroke={s.color}
            strokeWidth={s.dashed ? 1.5 : 2.5}
            strokeDasharray={s.dashed ? "5 4" : undefined}
            strokeLinejoin="round"
          />
          {!s.dashed &&
            s.values.map((v, i) => {
              if (v == null) return null;
              const [x, y] = pt(i, (v / 100) * R);
              return <circle key={i} cx={x} cy={y} r={4} fill={k === 0 ? colors?.[i] ?? s.color : s.color} stroke="#0b0b10" strokeWidth={1.5} />;
            })}
        </g>
      ))}

      {/* libellés */}
      {labels.map((l, i) => {
        const [x, y] = pt(i, R + 24);
        const v = series[0]?.values[i];
        const anchor = Math.abs(x - c) < 10 ? "middle" : x > c ? "start" : "end";
        return (
          <g key={l}>
            <text x={x} y={y} textAnchor={anchor} fontSize={12} fontWeight={700} fill={colors?.[i] ?? "#e4e4e7"}>{l}</text>
            <text x={x} y={y + 14} textAnchor={anchor} fontSize={11} fill="#a1a1aa">{valueLabels ? valueLabels[i] : v == null ? "—" : `${v}/100`}</text>
          </g>
        );
      })}
    </svg>
  );
}

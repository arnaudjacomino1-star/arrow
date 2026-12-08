import { buildDiagram, FORMATS, type CourtFormat, type Item } from "@/lib/court";

const COLORS = {
  joueur: "#38bdf8",
  adversaire: "#f43f5e",
  partenaire: "#22c55e",
  coach: "#facc15",
  balle: "#fde047",
  course: "#e4e4e7",
};

function ItemShape({ it, x, y }: { it: Item; x: number; y: number }) {
  switch (it.k) {
    case "joueur":
    case "adversaire":
    case "partenaire":
      return (
        <g>
          <circle cx={x} cy={y} r={10} fill={COLORS[it.k]} stroke="#0b0b10" strokeWidth={2} />
          <text x={x} y={y + 4} textAnchor="middle" fontSize={it.label && it.label.length > 1 ? 8 : 11} fontWeight={700} fill="#0b0b10">{it.label}</text>
        </g>
      );
    case "coach":
      return (
        <g>
          <rect x={x - 10} y={y - 10} width={20} height={20} rx={4} fill={COLORS.coach} stroke="#0b0b10" strokeWidth={2} />
          <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#0b0b10">C</text>
        </g>
      );
    case "panier":
      return (
        <g>
          <rect x={x - 8} y={y - 6} width={16} height={12} rx={2} fill="#52525b" stroke="#d4d4d8" strokeWidth={1.2} />
          <circle cx={x - 3} cy={y - 1} r={2.2} fill={COLORS.balle} />
          <circle cx={x + 3} cy={y - 1} r={2.2} fill={COLORS.balle} />
          <circle cx={x} cy={y + 3} r={2.2} fill={COLORS.balle} />
        </g>
      );
    case "plot":
      return <path d={`M${x} ${y - 7} L${x + 6} ${y + 5} L${x - 6} ${y + 5} Z`} fill="#fb923c" stroke="#0b0b10" strokeWidth={1} />;
    case "cerceau":
      return <circle cx={x} cy={y} r={11} fill="none" stroke={it.c ?? "#a855f7"} strokeWidth={3} />;
    case "cible":
      return (
        <g>
          <circle cx={x} cy={y} r={11} fill="#fff" />
          <circle cx={x} cy={y} r={7} fill="#ef4444" />
          <circle cx={x} cy={y} r={3} fill="#fff" />
        </g>
      );
    case "echelle":
      return (
        <g stroke="#facc15" strokeWidth={1.5} fill="none">
          <rect x={x - 8} y={y - 22} width={16} height={44} />
          {[-14, -6, 2, 10, 18].map((d) => <line key={d} x1={x - 8} x2={x + 8} y1={y + d - 4} y2={y + d - 4} />)}
        </g>
      );
    case "balle":
      return <circle cx={x} cy={y} r={3.5} fill={COLORS.balle} stroke="#0b0b10" strokeWidth={0.8} />;
  }
}

export function CourtDiagram({ template, format, idPrefix = "court" }: { template: string; format: CourtFormat; idPrefix?: string }) {
  const f = FORMATS[format] ?? FORMATS.adulte;
  const d = buildDiagram(template);

  const PW = 200; // largeur du terrain de jeu (simple)
  const PH = Math.max(220, Math.min(420, (PW * f.L) / f.W));
  const alley = f.Wd ? ((f.Wd - f.W) / 2 / f.W) * PW : 0;
  const m = 34 + alley;
  const VW = PW + m * 2;
  const VH = PH + 96;
  const top = 34;
  const sx = (x: number) => m + (x / 100) * PW;
  const sy = (y: number) => top + (y / 100) * PH;
  const netY = sy(50);
  const svc = f.service ? (f.service / f.L) * PH : 0;

  const arrowPath = (a: { from: [number, number]; to: [number, number]; bend?: number }) => {
    const [x1, y1] = [sx(a.from[0]), sy(a.from[1])];
    const [x2, y2] = [sx(a.to[0]), sy(a.to[1])];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const b = a.bend ?? 0;
    return `M${x1} ${y1} Q${mx - dy * b} ${my + dx * b} ${x2} ${y2}`;
  };

  const line = "#f4f4f5";
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="mx-auto h-auto w-full max-w-sm" role="img" aria-label={`Schéma du terrain ${f.label}`}>
      <defs>
        <marker id={`${idPrefix}-ball`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill={COLORS.balle} />
        </marker>
        <marker id={`${idPrefix}-run`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill={COLORS.course} />
        </marker>
      </defs>

      {/* sol */}
      <rect x={4} y={4} width={VW - 8} height={VH - 8} rx={14} fill="#0f172a" />
      <rect x={sx(0) - alley - 10} y={top - 12} width={PW + alley * 2 + 20} height={PH + 46} rx={6} fill={f.surface} />

      {/* zones */}
      {d.zones?.map((z, i) => (
        <g key={i}>
          <rect x={sx(z.x)} y={sy(z.y)} width={(z.w / 100) * PW} height={(z.h / 100) * PH} fill={z.c} opacity={0.28} />
          {z.label && <text x={sx(z.x + z.w / 2)} y={sy(z.y + z.h / 2) + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={z.c}>{z.label}</text>}
        </g>
      ))}

      {/* lignes */}
      <g stroke={line} strokeWidth={2} fill="none">
        {alley > 0 && <rect x={sx(0) - alley} y={sy(0)} width={PW + alley * 2} height={PH} />}
        <rect x={sx(0)} y={sy(0)} width={PW} height={PH} strokeDasharray={f.net === "aucun" ? "6 5" : undefined} />
        {svc > 0 && (
          <>
            <line x1={sx(0)} x2={sx(100)} y1={netY - svc} y2={netY - svc} />
            <line x1={sx(0)} x2={sx(100)} y1={netY + svc} y2={netY + svc} />
            <line x1={sx(50)} x2={sx(50)} y1={netY - svc} y2={netY + svc} />
          </>
        )}
        {f.net !== "aucun" && svc === 0 && <line x1={sx(50)} x2={sx(50)} y1={sy(0)} y2={sy(100)} strokeOpacity={0.35} />}
        <line x1={sx(50)} x2={sx(50)} y1={sy(0)} y2={sy(0) + 6} />
        <line x1={sx(50)} x2={sx(50)} y1={sy(100) - 6} y2={sy(100)} />
      </g>

      {/* filet */}
      <line
        x1={sx(0) - alley - 8}
        x2={sx(100) + alley + 8}
        y1={netY}
        y2={netY}
        stroke={f.net === "aucun" ? "#a1a1aa" : "#fafafa"}
        strokeWidth={f.net === "normal" ? 4 : 2.5}
        strokeDasharray={f.net === "aucun" ? "4 4" : f.net === "bas" ? "10 3" : undefined}
      />
      <text x={sx(100) + alley + 6} y={netY - 6} textAnchor="end" fontSize={9} fill="#d4d4d8">{f.net === "aucun" ? "corde / ligne" : "filet"}</text>

      {/* flèches */}
      {d.arrows.map((a, i) => (
        <path
          key={i}
          d={arrowPath(a)}
          fill="none"
          stroke={a.k === "balle" ? COLORS.balle : COLORS.course}
          strokeWidth={a.k === "balle" ? 2.2 : 1.8}
          strokeDasharray={a.k === "course" ? "5 4" : undefined}
          markerEnd={`url(#${idPrefix}-${a.k === "balle" ? "ball" : "run"})`}
          opacity={0.95}
        />
      ))}

      {/* éléments */}
      {d.items.map((it, i) => <ItemShape key={i} it={it} x={sx(it.x)} y={sy(it.y)} />)}

      {/* dimensions */}
      <text x={VW / 2} y={VH - 12} textAnchor="middle" fontSize={10} fill="#a1a1aa">{f.label} · {f.terrain.split("(")[0].trim()}</text>
    </svg>
  );
}

export function CourtLegend() {
  const row = "flex items-center gap-2";
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-zinc-300">
      <span className={row}><span className="h-3 w-3 rounded-full" style={{ background: COLORS.joueur }} />Joueur</span>
      <span className={row}><span className="h-3 w-3 rounded-full" style={{ background: COLORS.adversaire }} />Partenaire / adversaire</span>
      <span className={row}><span className="h-3 w-3 rounded-sm" style={{ background: COLORS.coach }} />Coach (lanceur)</span>
      <span className={row}><span className="h-0.5 w-5" style={{ background: COLORS.balle }} />Trajet de balle</span>
      <span className={row}><span className="h-0 w-5 border-t-2 border-dashed border-zinc-300" />Déplacement</span>
      <span className={row}><span className="h-0 w-0 border-x-[6px] border-b-[10px] border-x-transparent border-b-orange-400" />Plot</span>
      <span className={row}><span className="h-3 w-3 rounded-full border-2 border-violet-400" />Cerceau / cible</span>
      <span className={row}><span className="h-3 w-4 rounded-sm bg-zinc-600" />Panier de balles</span>
    </div>
  );
}

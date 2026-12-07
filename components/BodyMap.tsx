import { muscleLabel } from "@/lib/constants";

type Shape =
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number; rot?: number }
  | { kind: "rect"; x: number; y: number; w: number; h: number; r?: number }
  | { kind: "path"; d: string };

// Schéma simplifié : vue de face (x ≈ 55) et vue de dos (x ≈ 165)
const REGIONS: Record<string, Shape[]> = {
  // ----- FACE -----
  pectoraux: [
    { kind: "ellipse", cx: 47, cy: 48, rx: 9, ry: 7 },
    { kind: "ellipse", cx: 63, cy: 48, rx: 9, ry: 7 },
  ],
  deltoides: [
    { kind: "ellipse", cx: 35, cy: 41, rx: 6, ry: 7 },
    { kind: "ellipse", cx: 75, cy: 41, rx: 6, ry: 7 },
    { kind: "ellipse", cx: 145, cy: 41, rx: 6, ry: 7 },
    { kind: "ellipse", cx: 185, cy: 41, rx: 6, ry: 7 },
  ],
  biceps: [
    { kind: "ellipse", cx: 31, cy: 59, rx: 4.5, ry: 10, rot: 8 },
    { kind: "ellipse", cx: 79, cy: 59, rx: 4.5, ry: 10, rot: -8 },
  ],
  avant_bras: [
    { kind: "ellipse", cx: 27, cy: 82, rx: 4, ry: 11, rot: 10 },
    { kind: "ellipse", cx: 83, cy: 82, rx: 4, ry: 11, rot: -10 },
    { kind: "ellipse", cx: 137, cy: 82, rx: 4, ry: 11, rot: 10 },
    { kind: "ellipse", cx: 193, cy: 82, rx: 4, ry: 11, rot: -10 },
  ],
  abdominaux: [{ kind: "rect", x: 49, y: 57, w: 12, h: 30, r: 4 }],
  obliques: [
    { kind: "ellipse", cx: 43.5, cy: 72, rx: 3.5, ry: 11 },
    { kind: "ellipse", cx: 66.5, cy: 72, rx: 3.5, ry: 11 },
  ],
  adducteurs: [
    { kind: "ellipse", cx: 51.5, cy: 104, rx: 3, ry: 10 },
    { kind: "ellipse", cx: 58.5, cy: 104, rx: 3, ry: 10 },
  ],
  quadriceps: [
    { kind: "ellipse", cx: 45, cy: 112, rx: 6.5, ry: 18 },
    { kind: "ellipse", cx: 65, cy: 112, rx: 6.5, ry: 18 },
  ],
  // ----- DOS -----
  trapezes: [
    { kind: "path", d: "M165 28 L178 36 L172 50 L165 58 L158 50 L152 36 Z" },
    { kind: "path", d: "M50 31 L44 36 L50 37 Z M60 31 L66 36 L60 37 Z" },
  ],
  triceps: [
    { kind: "ellipse", cx: 141, cy: 59, rx: 4.5, ry: 10, rot: 8 },
    { kind: "ellipse", cx: 189, cy: 59, rx: 4.5, ry: 10, rot: -8 },
  ],
  dorsaux: [
    { kind: "ellipse", cx: 155, cy: 60, rx: 7.5, ry: 13, rot: -12 },
    { kind: "ellipse", cx: 175, cy: 60, rx: 7.5, ry: 13, rot: 12 },
  ],
  lombaires: [{ kind: "rect", x: 159, y: 72, w: 12, h: 15, r: 3 }],
  fessiers: [
    { kind: "ellipse", cx: 158, cy: 98, rx: 8, ry: 8.5 },
    { kind: "ellipse", cx: 172, cy: 98, rx: 8, ry: 8.5 },
  ],
  ischios: [
    { kind: "ellipse", cx: 156, cy: 124, rx: 6, ry: 15 },
    { kind: "ellipse", cx: 174, cy: 124, rx: 6, ry: 15 },
  ],
  mollets: [
    { kind: "ellipse", cx: 45, cy: 152, rx: 4, ry: 13 },
    { kind: "ellipse", cx: 65, cy: 152, rx: 4, ry: 13 },
    { kind: "ellipse", cx: 156, cy: 153, rx: 5, ry: 12 },
    { kind: "ellipse", cx: 174, cy: 153, rx: 5, ry: 12 },
  ],
};

const NEUTRAL: Shape[] = [
  // têtes, cous, mains, pieds
  { kind: "ellipse", cx: 55, cy: 17, rx: 9, ry: 11 },
  { kind: "rect", x: 51, y: 26, w: 8, h: 8, r: 2 },
  { kind: "ellipse", cx: 165, cy: 17, rx: 9, ry: 11 },
  { kind: "rect", x: 161, y: 26, w: 8, h: 6, r: 2 },
  { kind: "ellipse", cx: 25, cy: 98, rx: 3.5, ry: 5 },
  { kind: "ellipse", cx: 85, cy: 98, rx: 3.5, ry: 5 },
  { kind: "ellipse", cx: 135, cy: 98, rx: 3.5, ry: 5 },
  { kind: "ellipse", cx: 195, cy: 98, rx: 3.5, ry: 5 },
  { kind: "rect", x: 39, y: 130, w: 12, h: 8, r: 4 },
  { kind: "rect", x: 59, y: 130, w: 12, h: 8, r: 4 },
  { kind: "rect", x: 40, y: 166, w: 10, h: 5, r: 2 },
  { kind: "rect", x: 60, y: 166, w: 10, h: 5, r: 2 },
  { kind: "rect", x: 151, y: 166, w: 10, h: 5, r: 2 },
  { kind: "rect", x: 169, y: 166, w: 10, h: 5, r: 2 },
  // bassin face, haut du dos
  { kind: "path", d: "M44 88 L66 88 L62 96 L48 96 Z" },
];

function renderShape(s: Shape, key: string, fill: string, title?: string) {
  const common = { fill, stroke: "#0b0614", strokeWidth: 0.8 };
  const t = title ? <title>{title}</title> : null;
  if (s.kind === "ellipse")
    return (
      <ellipse key={key} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined} {...common}>
        {t}
      </ellipse>
    );
  if (s.kind === "rect")
    return (
      <rect key={key} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} {...common}>
        {t}
      </rect>
    );
  return (
    <path key={key} d={s.d} {...common}>
      {t}
    </path>
  );
}

export function BodyMap({ primary = [], secondary = [] }: { primary?: string[]; secondary?: string[] }) {
  const colorFor = (m: string) => (primary.includes(m) ? "#ef4444" : secondary.includes(m) ? "#8b5cf6" : "#2a1b48");

  return (
    <div>
      <svg viewBox="0 0 220 178" className="mx-auto w-full max-w-md" role="img" aria-label="Zones musculaires travaillées">
        {NEUTRAL.map((s, i) => renderShape(s, `n${i}`, "#1f1438"))}
        {Object.entries(REGIONS).flatMap(([muscle, shapes]) =>
          shapes.map((s, i) => renderShape(s, `${muscle}${i}`, colorFor(muscle), muscleLabel(muscle)))
        )}
        <text x="55" y="177" textAnchor="middle" fontSize="6" fill="#a1a1aa">FACE</text>
        <text x="165" y="177" textAnchor="middle" fontSize="6" fill="#a1a1aa">DOS</text>
      </svg>
      <div className="mt-3 flex justify-center gap-4 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-arrow-500" /> Principaux
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-violet-500" /> Secondaires
        </span>
      </div>
    </div>
  );
}

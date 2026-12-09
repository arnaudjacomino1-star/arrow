// =====================================================================
// Démonstrations animées : un personnage articulé (vue de profil, tourné
// vers la droite) qui enchaîne des « images clés ». Le résultat est un SVG
// animé (SMIL) : il bouge tout seul dans le navigateur, sans JavaScript.
//
// Angles en degrés, mesurés depuis la verticale vers le BAS, positifs vers
// l'AVANT (la droite). Le tronc est mesuré depuis la verticale vers le HAUT.
// =====================================================================

type Seg = [number, number]; // [segment haut, segment bas] (bras : bras/avant-bras ; jambe : cuisse/tibia)
export interface Pose {
  t?: number; // inclinaison du tronc (0 = droit, + = penché en avant)
  an?: Seg; // bras proche
  af?: Seg; // bras éloigné
  ln?: Seg; // jambe proche
  lf?: Seg; // jambe éloignée
  dx?: number; // décalage horizontal du bassin
  lift?: number; // décollé du sol (sauts)
  y?: number; // hauteur imposée du bassin (allongé, assis…)
  hang?: number; // mains accrochées à cette hauteur (barre)
}
type Equip = "barre" | "barre-dos" | "barre-hanches" | "halteres" | "kettlebell" | "ballon" | "poulie" | "aucun";
interface Pattern {
  label: string;
  frames: Pose[];
  dur?: number;
  equip?: Equip; // matériel par défaut
  decor?: (p0: Pts, all: Pts[]) => string; // éléments fixes (banc, box, barre de traction…)
}
interface Pts {
  hip: [number, number];
  sh: [number, number];
  head: [number, number];
  eN: [number, number]; hN: [number, number];
  eF: [number, number]; hF: [number, number];
  kN: [number, number]; fN: [number, number]; tN: [number, number];
  kF: [number, number]; fF: [number, number]; tF: [number, number];
}

const W = 260, H = 214, G = 196, CX = 125, TOP = 30; // TOP : marge au-dessus pour les bras levés
const L = { trunk: 52, head: 15, ua: 28, fa: 26, th: 42, sh: 40, toe: 9 };
const rad = (d: number) => (d * Math.PI) / 180;
const limb = (p: [number, number], a: number, len: number): [number, number] => [p[0] + len * Math.sin(rad(a)), p[1] + len * Math.cos(rad(a))];
const r1 = (n: number) => Math.round(n * 10) / 10;

function fk(p: Pose): Pts {
  const t = p.t ?? 0;
  const hip: [number, number] = [0, 0];
  const sh: [number, number] = [L.trunk * Math.sin(rad(t)), -L.trunk * Math.cos(rad(t))];
  const head: [number, number] = [sh[0] + L.head * Math.sin(rad(t)), sh[1] - L.head * Math.cos(rad(t))];
  const [an1, an2] = p.an ?? [0, 0];
  const [af1, af2] = p.af ?? p.an ?? [0, 0];
  const [ln1, ln2] = p.ln ?? [0, 0];
  const [lf1, lf2] = p.lf ?? p.ln ?? [0, 0];
  const eN = limb(sh, an1, L.ua), hN = limb(eN, an2, L.fa);
  const eF = limb(sh, af1, L.ua), hF = limb(eF, af2, L.fa);
  const kN = limb(hip, ln1, L.th), fN = limb(kN, ln2, L.sh);
  const kF = limb(hip, lf1, L.th), fF = limb(kF, lf2, L.sh);
  // le pied pointe vers l'avant, perpendiculaire au tibia (≈ à plat quand le tibia est vertical)
  const tN = limb(fN, ln2 + 90, L.toe), tF = limb(fF, lf2 + 90, L.toe);
  const pts: Pts = { hip, sh, head, eN, hN, eF, hF, kN, fN, tN, kF, fF, tF };
  // placement : barre (mains), hauteur imposée, ou point le plus bas posé au sol
  let dy: number;
  if (p.hang != null) dy = p.hang - Math.min(hN[1], hF[1]);
  else if (p.y != null) dy = p.y;
  else {
    const low = Math.max(...[fN, fF, tN, tF, hN, hF, kN, kF, hip, sh].map((q) => q[1]), head[1] + 9);
    dy = G - low - (p.lift ?? 0);
  }
  const dx = CX + (p.dx ?? 0);
  for (const k of Object.keys(pts) as (keyof Pts)[]) pts[k] = [r1(pts[k][0] + dx), r1(pts[k][1] + dy)];
  return pts;
}

const line = (...ps: [number, number][]) => ps.map((q) => q.join(",")).join(" ");

// ---------------------------------------------------------------------
// Poses de base
// ---------------------------------------------------------------------
const STAND: Pose = { t: 0, an: [0, 0], ln: [0, 0] };
const BAR_TOP = 10; // barre de traction
const bench = (x: number, top: number, w = 90) =>
  `<rect x="${x}" y="${top}" width="${w}" height="7" rx="2" fill="#52525b"/><line x1="${x + 8}" y1="${top + 7}" x2="${x + 8}" y2="${G}" stroke="#52525b" stroke-width="4"/><line x1="${x + w - 8}" y1="${top + 7}" x2="${x + w - 8}" y2="${G}" stroke="#52525b" stroke-width="4"/>`;
const box = (x: number, h: number, w = 46) => `<rect x="${x}" y="${G - h}" width="${w}" height="${h}" rx="3" fill="#57534e" stroke="#a8a29e" stroke-width="1.5"/>`;
const pullBar = (x1 = 60, x2 = 200, y = BAR_TOP) =>
  `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#d4d4d8" stroke-width="5" stroke-linecap="round"/><line x1="${x1}" y1="${y}" x2="${x1}" y2="${G}" stroke="#71717a" stroke-width="3"/><line x1="${x2}" y1="${y}" x2="${x2}" y2="${G}" stroke="#71717a" stroke-width="3"/>`;

export const PATTERNS: Record<string, Pattern> = {
  squat: {
    label: "Squat", equip: "barre-dos",
    frames: [
      { t: 6, an: [-55, 160], ln: [6, -4] },
      { t: 42, an: [-30, 175], ln: [100, -38] },
    ],
  },
  "squat-avant": {
    label: "Squat (charge devant)", equip: "halteres",
    frames: [
      { t: 2, an: [22, 168], ln: [4, -3] },
      { t: 22, an: [30, 172], ln: [105, -42] },
    ],
  },
  "squat-tete": {
    label: "Squat bras tendus", equip: "barre",
    frames: [
      { t: 2, an: [178, 180], ln: [4, -3] },
      { t: 22, an: [172, 176], ln: [105, -42] },
    ],
  },
  souleve: {
    label: "Soulevé de terre", equip: "barre",
    frames: [
      { t: 58, an: [-4, -4], ln: [62, -18] },
      { t: 2, an: [0, 0], ln: [2, 0] },
    ],
  },
  charniere: {
    label: "Charnière de hanche", equip: "barre",
    frames: [
      { t: 2, an: [0, 0], ln: [3, 0] },
      { t: 78, an: [0, 0], ln: [16, -8] },
    ],
  },
  fente: {
    label: "Fente", equip: "halteres",
    frames: [
      { t: 0, an: [0, 0], ln: [30, -8], lf: [-14, -10] },
      { t: 2, an: [0, 0], ln: [86, -4], lf: [-22, -94] },
    ],
  },
  bulgare: {
    label: "Squat bulgare", equip: "halteres",
    frames: [
      { t: 4, an: [0, 0], ln: [32, -4], lf: [-30, -118], dx: 10 },
      { t: 10, an: [0, 0], ln: [88, -4], lf: [-40, -150], dx: 10 },
    ],
    decor: () => bench(30, 160, 70),
  },
  montee: {
    label: "Montée sur box", equip: "halteres",
    frames: [
      { t: 10, an: [0, 0], ln: [78, -5], lf: [-6, -2], y: 120 },
      { t: 2, an: [0, 0], ln: [2, 0], lf: [80, -10], y: 96 },
    ],
    decor: () => box(140, 46, 62),
  },
  "hip-thrust": {
    label: "Hip thrust", equip: "barre-hanches",
    frames: [
      { t: -52, an: [78, 108], ln: [128, -22] },
      { t: -88, an: [96, 92], ln: [96, 0] },
    ],
    decor: (p0) => bench(p0.sh[0] - 60, p0.sh[1] + 6, 62),
  },
  pont: {
    label: "Pont fessier", equip: "aucun",
    frames: [
      { t: -90, an: [70, 70], ln: [132, -30] },
      { t: -112, an: [70, 70], ln: [112, -14] },
    ],
  },
  developpe: {
    label: "Développé couché", equip: "barre",
    frames: [
      { t: -90, an: [178, 180], ln: [62, 0], y: 140 },
      { t: -90, an: [22, 178], ln: [62, 0], y: 140 },
    ],
    decor: (p0) => bench(p0.hip[0] - 80, p0.hip[1] + 7, 96),
  },
  pompe: {
    label: "Pompe", equip: "aucun",
    frames: [
      { t: 66, an: [0, 0], ln: [-66, -66] },
      { t: 80, an: [-75, 45], ln: [-80, -80] },
    ],
  },
  dips: {
    label: "Dips", equip: "aucun",
    frames: [
      { t: 8, an: [0, 0], ln: [10, -40], hang: 118 },
      { t: 22, an: [-64, 14], ln: [20, -50], hang: 118 },
    ],
    decor: () => `<line x1="90" y1="118" x2="190" y2="118" stroke="#d4d4d8" stroke-width="5" stroke-linecap="round"/><line x1="100" y1="118" x2="100" y2="${G}" stroke="#71717a" stroke-width="3"/><line x1="180" y1="118" x2="180" y2="${G}" stroke="#71717a" stroke-width="3"/>`,
  },
  "developpe-epaules": {
    label: "Développé au-dessus de la tête", equip: "barre",
    frames: [
      { t: -2, an: [14, 166], ln: [3, 0] },
      { t: -2, an: [178, 180], ln: [3, 0] },
    ],
  },
  elevation: {
    label: "Élévation des bras", equip: "halteres",
    frames: [
      { t: 0, an: [4, 4], ln: [0, 0] },
      { t: 0, an: [86, 90], ln: [0, 0] },
    ],
  },
  curl: {
    label: "Curl", equip: "halteres",
    frames: [
      { t: 0, an: [4, 6], ln: [0, 0] },
      { t: 0, an: [6, 150], ln: [0, 0] },
    ],
  },
  triceps: {
    label: "Extension des triceps", equip: "poulie",
    frames: [
      { t: 6, an: [4, 100], ln: [4, 0] },
      { t: 6, an: [4, 4], ln: [4, 0] },
    ],
  },
  rowing: {
    label: "Rowing", equip: "barre",
    frames: [
      { t: 64, an: [0, 0], ln: [24, -10] },
      { t: 64, an: [-72, 8], ln: [24, -10] },
    ],
  },
  traction: {
    label: "Traction", equip: "aucun",
    frames: [
      { t: 0, an: [176, 180], ln: [14, -16], hang: BAR_TOP },
      { t: 0, an: [42, 172], ln: [24, -26], hang: BAR_TOP },
    ],
    decor: () => pullBar(),
  },
  "tirage-vertical": {
    label: "Tirage vertical", equip: "poulie",
    frames: [
      { t: -8, an: [174, 180], ln: [92, 0], y: 150 },
      { t: -14, an: [34, 168], ln: [92, 0], y: 150 },
    ],
    decor: () => bench(95, 157, 55),
  },
  suspension: {
    label: "Relevé de jambes suspendu", equip: "aucun",
    frames: [
      { t: 0, an: [178, 180], ln: [4, 0], hang: BAR_TOP },
      { t: -8, an: [178, 180], ln: [94, 94], hang: BAR_TOP },
    ],
    decor: () => pullBar(),
  },
  gainage: {
    label: "Gainage", equip: "aucun", dur: 3.2,
    frames: [
      { t: 78, an: [0, 90], ln: [-78, -78] },
      { t: 77, an: [0, 90], ln: [-77, -77] },
    ],
  },
  crunch: {
    label: "Relevé de buste", equip: "aucun",
    frames: [
      { t: -90, an: [100, 100], ln: [132, -24] },
      { t: -38, an: [120, 110], ln: [132, -24] },
    ],
  },
  burpee: {
    label: "Burpee", equip: "aucun", dur: 3.2,
    frames: [
      { t: 0, an: [0, 0], ln: [0, 0] },
      { t: 62, an: [10, 10], ln: [96, -44] },
      { t: 66, an: [0, 0], ln: [-66, -66] },
      { t: 0, an: [176, 180], ln: [0, 6], lift: 26 },
    ],
  },
  saut: {
    label: "Saut", equip: "aucun", dur: 1.8,
    frames: [
      { t: 28, an: [-42, -30], ln: [64, -32] },
      { t: 0, an: [174, 178], ln: [0, 8], lift: 38 },
    ],
  },
  "saut-box": {
    label: "Saut sur box", equip: "aucun", dur: 2,
    frames: [
      { t: 28, an: [-42, -30], ln: [64, -32], dx: -30 },
      { t: 20, an: [60, 70], ln: [70, -36], dx: 15, y: 118 },
    ],
    decor: () => box(140, 54, 60),
  },
  course: {
    label: "Course", equip: "aucun", dur: 0.9,
    frames: [
      { t: 10, an: [-40, 40], af: [48, 128], ln: [52, -42], lf: [-30, -84], lift: 6 },
      { t: 10, an: [48, 128], af: [-40, 40], ln: [-30, -84], lf: [52, -42], lift: 6 },
    ],
  },
  marche: {
    label: "Marche chargée", equip: "kettlebell", dur: 1.4,
    frames: [
      { t: 2, an: [0, 0], ln: [22, -2], lf: [-18, -20] },
      { t: 2, an: [0, 0], ln: [-18, -20], lf: [22, -2] },
    ],
  },
  swing: {
    label: "Kettlebell swing", equip: "kettlebell", dur: 1.6,
    frames: [
      { t: 62, an: [-16, -16], ln: [28, -12] },
      { t: -4, an: [88, 90], ln: [2, 0] },
    ],
  },
  arrache: {
    label: "Arraché", equip: "barre", dur: 2.8,
    frames: [
      { t: 58, an: [-4, -4], ln: [62, -18] },
      { t: -6, an: [0, 0], ln: [-4, 6], lift: 5 },
      { t: 18, an: [172, 176], ln: [104, -42] },
    ],
  },
  epaule: {
    label: "Épaulé", equip: "barre", dur: 2.8,
    frames: [
      { t: 58, an: [-4, -4], ln: [62, -18] },
      { t: -6, an: [0, 0], ln: [-4, 6], lift: 5 },
      { t: 18, an: [30, 170], ln: [104, -42] },
    ],
  },
  thruster: {
    label: "Squat + poussée", equip: "barre", dur: 2.2,
    frames: [
      { t: 20, an: [30, 170], ln: [104, -42] },
      { t: -2, an: [178, 180], ln: [2, 0] },
    ],
  },
  lancer: {
    label: "Lancer", equip: "ballon", dur: 1.8,
    frames: [
      { t: 26, an: [26, 160], ln: [70, -34] },
      { t: -8, an: [150, 150], ln: [0, 4], lift: 6 },
    ],
  },
  mollets: {
    label: "Montée sur pointes", equip: "aucun", dur: 1.6,
    frames: [
      { t: 0, an: [0, 0], ln: [0, 0] },
      { t: 0, an: [0, 0], ln: [0, 0], lift: 7 },
    ],
  },
  corde: {
    label: "Corde à sauter", equip: "aucun", dur: 0.6,
    frames: [
      { t: 0, an: [24, 64], ln: [4, -4] },
      { t: 0, an: [24, 64], ln: [2, 2], lift: 8 },
    ],
    decor: (p0) => `<ellipse cx="${p0.hip[0] + 4}" cy="${p0.hip[1] - 22}" rx="30" ry="${G - p0.hip[1] + 40}" fill="none" stroke="#a1a1aa" stroke-width="1.5" stroke-dasharray="3 3"/>`,
  },
  rameur: {
    label: "Rameur", equip: "aucun", dur: 2,
    frames: [
      { t: 24, an: [88, 90], ln: [128, 40], y: 172, dx: -20 },
      { t: -22, an: [-34, 82], ln: [92, 94], y: 172, dx: -50 },
    ],
    decor: () => `<line x1="50" y1="186" x2="235" y2="186" stroke="#71717a" stroke-width="4"/><rect x="200" y="150" width="14" height="36" rx="3" fill="#52525b"/>`,
  },
  velo: {
    label: "Vélo", equip: "aucun", dur: 0.8,
    frames: [
      { t: 38, an: [80, 80], ln: [70, -20], lf: [24, 16], y: 120 },
      { t: 38, an: [80, 80], ln: [24, 16], lf: [70, -20], y: 120 },
    ],
    decor: () => `<circle cx="104" cy="168" r="26" fill="none" stroke="#71717a" stroke-width="3"/><circle cx="214" cy="168" r="26" fill="none" stroke="#71717a" stroke-width="3"/><line x1="104" y1="168" x2="160" y2="168" stroke="#71717a" stroke-width="3"/><line x1="125" y1="128" x2="150" y2="168" stroke="#71717a" stroke-width="3"/><line x1="160" y1="168" x2="190" y2="118" stroke="#71717a" stroke-width="3"/><line x1="190" y1="118" x2="214" y2="168" stroke="#71717a" stroke-width="3"/>`,
  },
  nage: {
    label: "Nage", equip: "aucun", dur: 1.6,
    frames: [
      { t: 90, an: [92, 92], af: [-80, -80], ln: [-90, -86], lf: [-88, -94], y: 120 },
      { t: 90, an: [-80, -80], af: [92, 92], ln: [-88, -94], lf: [-90, -86], y: 120 },
    ],
    decor: () => `<path d="M10 112 q15 -6 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" fill="none" stroke="#38bdf8" stroke-width="2"/><rect x="0" y="112" width="${W}" height="${G - 112}" fill="#0284c7" opacity="0.18"/>`,
  },
  etirement: {
    label: "Étirement", equip: "aucun", dur: 4,
    frames: [
      { t: 0, an: [170, 175], ln: [0, 0] },
      { t: 96, an: [0, 0], ln: [4, -2] },
    ],
  },
  "fente-etirement": {
    label: "Étirement en fente", equip: "aucun", dur: 4,
    frames: [
      { t: 0, an: [0, 0], ln: [84, -4], lf: [-40, -100] },
      { t: -8, an: [176, 180], ln: [88, -4], lf: [-46, -104] },
    ],
  },
  quadrupedie: {
    label: "À quatre pattes", equip: "aucun", dur: 2.4,
    frames: [
      { t: 90, an: [0, 0], ln: [0, -90] },
      { t: 90, an: [92, 90], af: [0, 0], ln: [0, -90], lf: [-90, -90] },
    ],
  },
  equilibre: {
    label: "Équilibre sur une jambe", equip: "aucun", dur: 2.6,
    frames: [
      { t: 2, an: [28, 28], af: [-20, -20], ln: [0, 0], lf: [50, -40] },
      { t: 8, an: [40, 40], af: [-28, -28], ln: [8, -8], lf: [62, -50] },
    ],
  },
  "leg-curl": {
    label: "Flexion des jambes", equip: "aucun",
    frames: [
      { t: 90, an: [92, 92], ln: [-90, -90], y: 130 },
      { t: 90, an: [92, 92], ln: [-90, 176], y: 130 },
    ],
    decor: () => bench(55, 137, 150),
  },
  "leg-ext": {
    label: "Extension des jambes", equip: "aucun",
    frames: [
      { t: -6, an: [10, 10], ln: [90, 4], y: 140 },
      { t: -6, an: [10, 10], ln: [90, 88], y: 140 },
    ],
    decor: () => bench(80, 147, 60),
  },
};

// ---------------------------------------------------------------------
// Rendu SVG animé
// ---------------------------------------------------------------------
function equipAt(kind: Equip, p: Pts): string {
  const [hx, hy] = p.hN;
  switch (kind) {
    case "barre":
      return `<circle cx="${hx}" cy="${hy}" r="15" fill="#3f3f46" stroke="#d4d4d8" stroke-width="2"/><circle cx="${hx}" cy="${hy}" r="3" fill="#d4d4d8"/>`;
    case "barre-dos":
      return `<circle cx="${r1(p.sh[0] - 3)}" cy="${r1(p.sh[1] + 2)}" r="15" fill="#3f3f46" stroke="#d4d4d8" stroke-width="2"/><circle cx="${r1(p.sh[0] - 3)}" cy="${r1(p.sh[1] + 2)}" r="3" fill="#d4d4d8"/>`;
    case "barre-hanches":
      return `<circle cx="${p.hip[0]}" cy="${r1(p.hip[1] - 12)}" r="15" fill="#3f3f46" stroke="#d4d4d8" stroke-width="2"/>`;
    case "halteres":
      return `<rect x="${r1(hx - 9)}" y="${r1(hy - 4)}" width="18" height="8" rx="3" fill="#a1a1aa"/>`;
    case "kettlebell":
      return `<circle cx="${hx}" cy="${r1(hy + 9)}" r="8" fill="#52525b" stroke="#a1a1aa" stroke-width="1.5"/>`;
    case "ballon":
      return `<circle cx="${hx}" cy="${hy}" r="10" fill="#b45309" stroke="#fcd34d" stroke-width="1.5"/>`;
    default:
      return "";
  }
}

/** Anime chaque attribut d'un élément entre les images clés. */
function anim(attr: string, values: string[], dur: number) {
  const n = values.length;
  const vals = [...values, values[0]];
  const kt = vals.map((_, i) => r1((i / n) * 1000) / 1000).join(";");
  const splines = Array(n).fill("0.45 0 0.55 1").join(";");
  return `<animate attributeName="${attr}" dur="${dur}s" repeatCount="indefinite" values="${vals.join(";")}" keyTimes="${kt}" calcMode="spline" keySplines="${splines}"/>`;
}

/** Équipement animé : on génère la forme pour chaque image et on anime position/attributs. */
function animatedEquip(kind: Equip, frames: Pts[], dur: number) {
  if (kind === "aucun") return "";
  // On déplace le groupe de l'équipement avec un translate animé, à partir de la 1re image.
  const base = equipAt(kind, frames[0]);
  const ref = (p: Pts) => (kind === "barre-dos" ? p.sh : kind === "barre-hanches" ? p.hip : p.hN);
  const r0 = ref(frames[0]);
  const vals = frames.map((p) => `${r1(ref(p)[0] - r0[0])} ${r1(ref(p)[1] - r0[1])}`);
  const n = vals.length;
  const all = [...vals, vals[0]];
  const kt = all.map((_, i) => r1((i / n) * 1000) / 1000).join(";");
  return `<g>${base}<animateTransform attributeName="transform" type="translate" dur="${dur}s" repeatCount="indefinite" values="${all.join(";")}" keyTimes="${kt}" calcMode="spline" keySplines="${Array(n).fill("0.45 0 0.55 1").join(";")}"/></g>`;
}

export function movementSvg(key: string, opts: { equip?: Equip; frame?: number; color?: string; id?: string } = {}): string {
  const pat = PATTERNS[key] ?? PATTERNS.squat;
  const dur = pat.dur ?? 2.4;
  const frames = pat.frames.map(fk);
  const equip = opts.equip ?? pat.equip ?? "aucun";
  const c = opts.color ?? "#f97316";
  const far = "#71717a";
  const still = opts.frame != null; // rendu fixe (pour vérification)
  const F = still ? [frames[Math.min(opts.frame!, frames.length - 1)]] : frames;

  const poly = (sel: (p: Pts) => [number, number][], stroke: string, w: number) => {
    const values = F.map((p) => line(...sel(p)));
    return `<polyline points="${values[0]}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${still ? "" : anim("points", values, dur)}</polyline>`;
  };
  const head = `<circle cx="${F[0].head[0]}" cy="${F[0].head[1]}" r="9" fill="${c}">${still ? "" : anim("cx", F.map((p) => String(p.head[0])), dur) + anim("cy", F.map((p) => String(p.head[1])), dur)}</circle>`;
  const equipSvg = still ? equipAt(equip, F[0]) : animatedEquip(equip, frames, dur);
  const cable =
    equip === "poulie"
      ? `<polyline points="${line([F[0].hN[0] + 40, 30], F[0].hN)}" stroke="#a1a1aa" stroke-width="1.5" fill="none">${still ? "" : anim("points", F.map((p) => line([F[0].hN[0] + 40, 30], p.hN)), dur)}</polyline><rect x="${F[0].hN[0] + 34}" y="18" width="14" height="14" rx="2" fill="#52525b"/>`
      : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-TOP} ${W} ${H + TOP}" role="img" aria-label="Démonstration : ${pat.label}">
<rect y="${-TOP}" width="${W}" height="${H + TOP}" rx="16" fill="#0f172a"/>
<line x1="12" y1="${G}" x2="${W - 12}" y2="${G}" stroke="#334155" stroke-width="3" stroke-linecap="round"/>
${pat.decor ? pat.decor(frames[0], frames) : ""}
${cable}
${poly((p) => [p.hip, p.kF, p.fF, p.tF], far, 7)}
${poly((p) => [p.sh, p.eF, p.hF], far, 6)}
${poly((p) => [p.hip, p.sh], c, 9)}
${poly((p) => [p.hip, p.kN, p.fN, p.tN], c, 7)}
${equipSvg}
${poly((p) => [p.sh, p.eN, p.hN], c, 6)}
${head}
</svg>`;
}

// ---------------------------------------------------------------------
// Quel mouvement pour quel exercice ?
// ---------------------------------------------------------------------
const RULES: [string, RegExp][] = [
  ["etirement", /^mobilité|^étirement|auto-massage|^routine|rotation thoracique|routine entre les points/i],
  ["developpe-epaules", /shoulder to overhead|handstand/i],
  ["charniere", /jefferson/i],
  ["quadrupedie", /bear crawl/i],
  ["gainage", /pallof|mountain climber|front lever|tuck planche|planche \(|back lever|human flag/i],
  ["marche", /plate pinch|pince disques|mêlée|plaquage|sled push|sled pull|poussée de traîneau|tirage de traîneau/i],
  ["equilibre", /proprio|équilibre|unipodal|star excursion|coussin/i],
  ["nage", /\bnage\b|natation|crawl|brasse|coulée|plongé|10 × 100 m/i],
  ["velo", /vélo|bike|cyclisme|pédal|home trainer|cadence|braquet/i],
  ["rameur", /rameur|ergomètre|concept2|skierg|ski erg/i],
  ["corde", /corde à sauter|unders|saut à la corde/i],
  ["burpee", /burpee|sprawl|circuit|chipper|emom|tabata|hiit|amrap/i],
  ["course", /simulation|hyrox \d|demi-stations|roxzone|compromised|course compromise/i],
  ["arrache", /arraché|snatch/i],
  ["epaule", /épaulé|clean(?! grip)|power clean/i],
  ["thruster", /thruster|wall ball|cluster|ground to overhead/i],
  ["lancer", /lancer|med ball|slam/i],
  ["swing", /swing/i],
  ["traction", /traction|pull-up|chin-up|muscle-up|lock-off|rope climb|tractions? archer|tirage de serviette/i],
  ["suspension", /suspendu|toes to bar|knees to elbows|relevés? de (jambes|genoux)|leg raise|dead hang|suspension(?! sur)|hangboard|poutre|genoux à la barre/i],
  ["tirage-vertical", /tirage vertical|lat pulldown|tirage (poitrine|nuque)/i],
  ["dips", /dips/i],
  ["leg-curl", /leg curl|nordic|glute-ham|flexion des jambes/i],
  ["leg-ext", /leg extension|extension de jambe|extension des jambes|sissy/i],
  ["elevation", /élévation|oiseau|face pull|pull-apart|rotation externe|rotation interne|y raise|y-t-w|rowing menton|cuban|shrug|reverse pec deck|coiffe|épaule (du|de l')/i],
  ["curl", /curl|biceps|marteau|zottman|poignet|avant-bras|coude/i],
  ["triceps", /triceps|barre au front|extension (à la poulie|triceps|au-dessus)|kickback triceps|pushdown/i],
  ["pompe", /pompe|push-up|planche lestée|wall walk/i],
  ["crunch", /crunch|sit-up|relevé de buste|v-ups|abdos|russian twist|flexion latérale|rainbow|rotation landmine|woodchop/i],
  ["developpe", /développé couché|développé (incliné|décliné)|bench press|floor press|board press|pin press|spoto|larsen|squeeze press|jm press|tate press|^écarté|pec deck|pullover|chest press|floor fly/i],
  ["developpe-epaules", /développé (militaire|épaules|arnold)|\bpress\b|jerk|jeté|push press|z press|landmine press|bradford|handstand|hspu|pike/i],
  ["rowing", /rowing|row\b|tirage (horizontal|bras tendus|unilatéral)|seal row|kroc|meadows|renegade|australian|ring row/i],
  ["hip-thrust", /hip thrust|frog pump/i],
  ["pont", /pont fessier|glute bridge|pont (une|sur)/i],
  ["bulgare", /bulgare|split squat|shrimp/i],
  ["montee", /step-up|montée sur (box|banc)|step-down|step over|box step/i],
  ["fente", /fente|lunge|skater squat|curtsy|pistol|cossack/i],
  ["saut-box", /box jump|saut sur (la )?box|sauts? en contre-haut/i],
  ["saut", /saut|jump|bond|plio|haies|depth|cloche-pied|squat sauté|tuck jump|détente|ciseaux|sauts latéraux|réception/i],
  ["lancer", /lancer|med ball|slam|throw|passe|lancers de poids|tirs? (après|au)|swings lestés/i],
  ["souleve", /soulevé de terre|deadlift|rack pull|block pull|trap bar|tirage d'(arraché|épaulé)|clean pull|snatch pull|high pull|sumo/i],
  ["charniere", /roumain|good morning|hyperextension|reverse hyper|pull-through|charnière|jefferson|stiff/i],
  ["squat-tete", /overhead squat|sots press/i],
  ["mollets", /mollet|calf|pointes|tibialis/i],
  ["squat-avant", /goblet|front squat|zercher|squat (haltères|kettlebell|sumo|à l'élastique|talons|décliné)|landmine squat|pendulum|hack squat|presse|v-squat|chaise/i],
  ["squat", /squat/i],
    ["gainage", /gainage|planche|plank|hollow|l-sit|superman|copenhagen|dead bug|isométrie|wall sit|frog stand|corbeau|nuque/i],
  ["quadrupedie", /quatre pattes|quadrupédie|bird dog|bear crawl|animal flow|chat-vache|cat-camel|thread the needle/i],
  ["marche", /carry|farmer|marche|sandbag|traîneau|suitcase|walk/i],
  ["fente-etirement", /fléchisseurs de hanche|fente basse|couch stretch|world's greatest|étirement en fente|pigeon/i],
  ["etirement", /étirement|stretch|mobilité|souplesse|pince|chien tête|cobra|enfant|posture|routine|flow|rotations? (de|d')|cars\)|foam roller|auto-massage|dislocation|papillon|grenouille|frog|90\/90|shin box|respiration|skin the cat|wall slides/i],
  ["course", /course|sprint|footing|fractionn|vma|navette|fartlek|accélération|déplacement|agilit|shadow|échelle|zig|pas chassés|pas glissés|côtes?|tempo run|sortie|allure|test 5|cooper|bronco|yo-yo|suicides|split-step|étoile|escaliers|descente|intermittent|piste|starting|feintes|gammes|éducatif|points simulés|fifa/i],
];

// WODs de référence : le mouvement principal du WOD
const WODS: [string, RegExp][] = [
  ["thruster", /fran|kelly|karen/i],
  ["traction", /cindy|murph|chelsea|barbara|angie|mary|lynne|\bjt\b|amanda|nate/i],
  ["epaule", /grace|isabel|randy|elizabeth/i],
  ["souleve", /diane|\bdt\b|linda/i],
  ["corde", /annie/i],
  ["course", /helen|eva|nancy|michael/i],
  ["rameur", /jackie|filthy|fight gone/i],
];

const MUSCLE_DEFAULT: [string, string][] = [
  ["quadriceps", "squat"], ["fessiers", "pont"], ["ischios", "charniere"], ["pectoraux", "pompe"], ["dorsaux", "rowing"],
  ["deltoides", "elevation"], ["biceps", "curl"], ["triceps", "triceps"], ["abdominaux", "crunch"], ["obliques", "crunch"],
  ["lombaires", "charniere"], ["mollets", "mollets"], ["adducteurs", "fente"], ["trapezes", "elevation"], ["avant_bras", "curl"],
];

export interface MoveChoice { key: string; label: string; equip: Equip }

export function movementFor(ex: { name: string; sports?: string[] | null; primary_muscles?: string[] | null; equipment?: string[] | null }): MoveChoice {
  const n = ex.name;
  let key = /^wod /i.test(n) ? WODS.find(([, re]) => re.test(n))?.[0] : undefined;
  key = key ?? RULES.find(([, re]) => re.test(n))?.[0];
  if (!key) {
    const sp = ex.sports ?? [];
    const pm = ex.primary_muscles ?? [];
    if (sp.includes("natation")) key = "nage";
    else if (sp.includes("cyclisme")) key = "velo";
    else if (
      sp.some((s) => ["course", "trail", "athletisme", "cardio", "football", "rugby", "basket", "handball", "tennis", "padel", "badminton", "volley"].includes(s)) &&
      pm.some((m) => ["quadriceps", "mollets", "ischios", "fessiers"].includes(m)) &&
      !pm.some((m) => ["pectoraux", "dorsaux", "biceps", "triceps", "deltoides", "avant_bras"].includes(m))
    )
      key = "course";
    else if (sp.includes("mobilite")) key = "etirement";
    else key = MUSCLE_DEFAULT.find(([m]) => (ex.primary_muscles ?? []).includes(m))?.[1] ?? "squat";
  }
  const pat = PATTERNS[key];
  // Matériel d'après la fiche
  const eq = (ex.equipment ?? []).join(" ").toLowerCase() + " " + n.toLowerCase();
  let equip: Equip = pat.equip ?? "aucun";
  if (["barre", "barre-dos", "barre-hanches", "halteres", "kettlebell", "ballon", "poulie"].includes(equip)) {
    if (/kettlebell/.test(eq)) equip = "kettlebell";
    else if (/med ball|wall ball|slam|ballon/.test(eq)) equip = "ballon";
    else if (/poulie|câble|cable|élastique/.test(eq)) equip = "poulie";
    else if (/haltère/.test(eq)) equip = "halteres";
    else if (/barre|smith|trap bar|landmine/.test(eq)) equip = key === "squat" ? "barre-dos" : key === "hip-thrust" ? "barre-hanches" : "barre";
    else if (/aucun|poids du corps/.test(eq) || !eq.trim()) equip = "aucun";
  }
  return { key, label: pat.label, equip };
}

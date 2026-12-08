// =====================================================================
// Tennis : formats de terrain (Galaxie + adulte) et schémas d'exercices
// Repères Galaxie Tennis (FFT) / Tennis Play & Stay (ITF) — indicatifs.
// =====================================================================

export type CourtFormat = "blanc" | "violet" | "rouge" | "orange" | "vert" | "adulte";

export interface FormatInfo {
  slug: CourtFormat;
  label: string;
  age: string;
  terrain: string;
  filet: string;
  balle: string;
  raquette: string;
  // géométrie (mètres) pour le dessin
  L: number; // longueur
  W: number; // largeur du terrain de jeu
  Wd?: number; // largeur double (couloirs)
  service?: number; // distance filet → ligne de service
  net: "aucun" | "bas" | "normal";
  surface: string;
  accent: string;
}

export const FORMATS: Record<CourtFormat, FormatInfo> = {
  blanc: {
    slug: "blanc", label: "Galaxie blanc", age: "4 à 6 ans", terrain: "Petit espace de 6 à 8 m (salle, cour), sans vrai filet (corde ou ligne au sol)",
    filet: "Pas de filet, ou une corde / un banc", balle: "Ballon ou balle mousse (grosse et lente)", raquette: "17 à 19 pouces (43-48 cm)",
    L: 7, W: 4.5, net: "aucun", surface: "#3b3f6b", accent: "#e5e7eb",
  },
  violet: {
    slug: "violet", label: "Galaxie violet", age: "5 à 7 ans", terrain: "Terrain de 8 à 11 m × 5 m environ (mini-terrain)",
    filet: "Mini-filet d'environ 0,50 à 0,80 m", balle: "Balle mousse violette", raquette: "19 à 21 pouces (48-53 cm)",
    L: 9.5, W: 5, net: "bas", surface: "#4c2a85", accent: "#a855f7",
  },
  rouge: {
    slug: "rouge", label: "Galaxie rouge", age: "5 à 10 ans", terrain: "Terrain de 11 à 13 m × 5,5 à 6 m (en travers d'un grand terrain)",
    filet: "0,80 m environ", balle: "Balle rouge (environ 75 % plus lente)", raquette: "21 à 23 pouces (53-58 cm)",
    L: 12, W: 5.8, net: "normal", surface: "#7f1d1d", accent: "#ef4444",
  },
  orange: {
    slug: "orange", label: "Galaxie orange", age: "7 à 12 ans", terrain: "Terrain de 18 m × 6,5 à 8,2 m",
    filet: "0,80 à 0,91 m", balle: "Balle orange (environ 50 % plus lente)", raquette: "23 à 25 pouces (58-63 cm)",
    L: 18, W: 6.5, service: 5.5, net: "normal", surface: "#9a3412", accent: "#f97316",
  },
  vert: {
    slug: "vert", label: "Galaxie vert", age: "8 à 14 ans", terrain: "Grand terrain : 23,77 m × 8,23 m (simple)",
    filet: "0,914 m au centre", balle: "Balle verte (environ 25 % plus lente)", raquette: "25 à 26 pouces (63-66 cm)",
    L: 23.77, W: 8.23, Wd: 10.97, service: 6.4, net: "normal", surface: "#166534", accent: "#84cc16",
  },
  adulte: {
    slug: "adulte", label: "Terrain adulte", age: "Ados et adultes", terrain: "23,77 m × 8,23 m (simple) / 10,97 m (double)",
    filet: "0,914 m au centre, 1,07 m aux poteaux", balle: "Balle jaune (normale)", raquette: "27 pouces (68,5 cm)",
    L: 23.77, W: 8.23, Wd: 10.97, service: 6.4, net: "normal", surface: "#1e3a8a", accent: "#38bdf8",
  },
};

export function formatForLevel(level: string | null | undefined): CourtFormat {
  if (!level) return "adulte";
  if (level.startsWith("galaxie_")) return level.replace("galaxie_", "") as CourtFormat;
  return "adulte";
}

// ---------- Schémas ----------
// Repère : x = 0 → 100 en largeur du terrain de jeu, y = 0 (fond du haut) → 100 (fond du bas). Filet en y = 50.
export type ItemKind = "joueur" | "adversaire" | "partenaire" | "coach" | "panier" | "plot" | "cerceau" | "cible" | "echelle" | "balle";
export interface Item { k: ItemKind; x: number; y: number; c?: string; label?: string }
export interface Arrow { from: [number, number]; to: [number, number]; k: "balle" | "course"; bend?: number }
export interface Zone { x: number; y: number; w: number; h: number; c: string; label?: string }
export interface Diagram { items: Item[]; arrows: Arrow[]; zones?: Zone[] }

export const TEMPLATES: { slug: string; label: string }[] = [
  { slug: "lancer", label: "Lancer du coach → frappe" },
  { slug: "echange", label: "Échange dans l'axe (coopération)" },
  { slug: "croise", label: "Échange croisé" },
  { slug: "cibles", label: "Viser des cibles" },
  { slug: "service", label: "Service vers le carré" },
  { slug: "retour", label: "Service / retour" },
  { slug: "volee", label: "Volée au filet" },
  { slug: "approche", label: "Montée au filet (approche + volée)" },
  { slug: "lob", label: "Lob / smash" },
  { slug: "defense", label: "Défense en déplacement" },
  { slug: "deplacements", label: "Déplacements en étoile" },
  { slug: "parcours", label: "Parcours d'appuis puis frappe" },
  { slug: "jeu-balles", label: "Jeu de ramassage / relais" },
  { slug: "individuel", label: "Travail individuel balle-raquette" },
  { slug: "match", label: "Match / points en simple" },
  { slug: "double", label: "Match en double" },
  { slug: "zones", label: "Zones de jeu (défendre / construire / attaquer)" },
  { slug: "essuie-glace", label: "Essuie-glace coup droit / revers" },
];

const J = (x: number, y: number, label = "J"): Item => ({ k: "joueur", x, y, label });
const A = (x: number, y: number, label = "A"): Item => ({ k: "adversaire", x, y, label });
const C = (x: number, y: number): Item => ({ k: "coach", x, y, label: "C" });
const ball = (from: [number, number], to: [number, number], bend = 0): Arrow => ({ from, to, k: "balle", bend });
const run = (from: [number, number], to: [number, number], bend = 0): Arrow => ({ from, to, k: "course", bend });

export function buildDiagram(template: string): Diagram {
  switch (template) {
    case "lancer":
      return { items: [C(50, 36), { k: "panier", x: 62, y: 34 }, J(50, 90)], arrows: [ball([50, 38], [50, 86], 0.1), ball([50, 88], [50, 14], -0.12)] };
    case "echange":
      return { items: [J(50, 95), A(50, 5, "P")], arrows: [ball([50, 93], [50, 8], 0.18), ball([50, 7], [50, 92], 0.18)] };
    case "croise":
      return { items: [J(22, 95), A(78, 5, "P")], arrows: [ball([24, 93], [76, 8], 0.12), ball([76, 7], [24, 92], 0.12)] };
    case "cibles":
      return {
        items: [C(50, 36), J(50, 92), { k: "cerceau", x: 18, y: 14, c: "#ef4444" }, { k: "cerceau", x: 50, y: 22, c: "#eab308" }, { k: "cerceau", x: 82, y: 14, c: "#3b82f6" }],
        arrows: [ball([50, 38], [50, 86], 0.1), ball([50, 90], [20, 16], -0.1)],
      };
    case "service":
      return { items: [J(58, 103, "S"), { k: "panier", x: 72, y: 104 }], zones: [{ x: 0, y: 26, w: 50, h: 24, c: "#22c55e", label: "Cible" }], arrows: [ball([57, 101], [22, 36], -0.08)] };
    case "retour":
      return { items: [A(58, -3, "S"), J(26, 102, "R")], zones: [{ x: 0, y: 50, w: 50, h: 24, c: "#eab308" }], arrows: [ball([57, -1], [24, 68], 0.06), ball([26, 99], [62, 12], -0.1)] };
    case "volee":
      return { items: [C(50, 12), { k: "panier", x: 62, y: 10 }, J(50, 62)], arrows: [ball([50, 15], [50, 59], 0), ball([50, 60], [16, 12], 0.08), ball([50, 60], [84, 12], -0.08)] };
    case "approche":
      return { items: [C(50, 8), J(50, 95)], arrows: [ball([50, 10], [50, 72], 0.1), run([50, 93], [50, 76], 0), run([50, 72], [55, 60], 0), ball([52, 60], [88, 10], -0.05)] };
    case "lob":
      return { items: [A(50, 40, "A"), J(50, 95)], arrows: [ball([50, 93], [50, 8], 0.45), run([50, 41], [50, 12], -0.1)] };
    case "defense":
      return { items: [C(50, 12), { k: "panier", x: 62, y: 10 }, J(50, 98)], arrows: [ball([50, 14], [6, 92], 0.06), ball([50, 14], [94, 92], -0.06), run([46, 98], [10, 96], 0), run([54, 98], [90, 96], 0)] };
    case "deplacements":
      return {
        items: [J(50, 84), { k: "plot", x: 12, y: 66 }, { k: "plot", x: 88, y: 66 }, { k: "plot", x: 12, y: 100 }, { k: "plot", x: 88, y: 100 }, { k: "plot", x: 50, y: 58 }],
        arrows: [run([48, 82], [14, 68]), run([52, 82], [86, 68]), run([48, 86], [14, 98]), run([52, 86], [86, 98]), run([50, 81], [50, 61])],
      };
    case "parcours":
      return {
        items: [{ k: "echelle", x: 30, y: 98 }, { k: "cerceau", x: 42, y: 88, c: "#a855f7" }, { k: "cerceau", x: 54, y: 84, c: "#a855f7" }, J(62, 78), C(50, 30), { k: "plot", x: 18, y: 100 }],
        arrows: [run([22, 99], [40, 90], 0.1), run([44, 87], [60, 80], 0.1), ball([50, 32], [62, 74], 0.1), ball([62, 76], [30, 10], -0.1)],
      };
    case "jeu-balles":
      return {
        items: [
          { k: "cerceau", x: 25, y: 96, c: "#ef4444" }, { k: "cerceau", x: 75, y: 96, c: "#3b82f6" },
          { k: "balle", x: 20, y: 30 }, { k: "balle", x: 45, y: 18 }, { k: "balle", x: 70, y: 35 }, { k: "balle", x: 85, y: 15 }, { k: "balle", x: 35, y: 45 },
          J(25, 86, "1"), J(75, 86, "2"),
        ],
        arrows: [run([25, 84], [36, 46], 0.1), run([75, 84], [70, 37], -0.1)],
      };
    case "individuel":
      return { items: [J(30, 70, "1"), J(70, 70, "2"), J(30, 30, "3"), J(70, 30, "4"), { k: "balle", x: 34, y: 64 }, { k: "balle", x: 74, y: 64 }, { k: "balle", x: 34, y: 24 }, { k: "balle", x: 74, y: 24 }], arrows: [] };
    case "match":
      return { items: [J(50, 97), A(50, 3)], arrows: [ball([50, 95], [30, 10], 0.1), ball([30, 8], [75, 90], 0.1)] };
    case "double":
      return { items: [J(28, 97, "J1"), J(70, 62, "J2"), A(72, 3, "A1"), A(30, 38, "A2")], arrows: [ball([28, 95], [72, 8], 0.1)] };
    case "zones":
      return {
        items: [J(50, 92), A(50, 6)],
        zones: [
          { x: 0, y: 88, w: 100, h: 12, c: "#ef4444", label: "Défendre" },
          { x: 0, y: 70, w: 100, h: 18, c: "#eab308", label: "Construire" },
          { x: 0, y: 50, w: 100, h: 20, c: "#22c55e", label: "Attaquer" },
        ],
        arrows: [ball([50, 8], [50, 64], 0.1)],
      };
    case "essuie-glace":
      return { items: [C(50, 12), { k: "panier", x: 62, y: 10 }, J(50, 92), { k: "plot", x: 50, y: 100 }], arrows: [ball([50, 14], [22, 88], 0.08), ball([50, 14], [78, 88], -0.08), run([48, 92], [26, 90]), run([52, 92], [74, 90])] };
    default:
      return { items: [J(50, 92)], arrows: [] };
  }
}

export interface CourtDiagramData {
  template: string;
  format?: CourtFormat;
  notes?: string;
}

// Mise en place conseillée pour chaque schéma
export const TEMPLATE_HINTS: Record<string, string> = {
  lancer: "Le coach se place au filet avec le panier et lance à la main (jeunes) ou à la raquette. L'élève frappe depuis le fond, puis ramasse.",
  echange: "Deux joueurs face à face dans l'axe du terrain. On compte les échanges sans faute.",
  croise: "Les joueurs sont en diagonale : la balle doit traverser le terrain en croisé (coup droit contre coup droit, ou revers contre revers).",
  cibles: "Poser 2-3 cerceaux de couleur dans le camp opposé. Chaque couleur rapporte des points différents.",
  service: "Le serveur est derrière la ligne de fond, panier à côté. Viser le carré de service en diagonale (zone verte).",
  retour: "Un serveur, un relanceur en diagonale. Le relanceur vise le fond du court ou une cible.",
  volee: "L'élève est à 2-3 m du filet, le coach lance de l'autre côté. Volée vers les côtés, sans grand geste.",
  approche: "Le coach donne une balle courte : l'élève avance, frappe l'approche, termine au filet et conclut à la volée.",
  lob: "L'adversaire est au filet. Le joueur du fond joue un lob haut par-dessus ; l'adversaire recule pour smasher.",
  defense: "Le coach envoie à gauche puis à droite, loin. L'élève court, renvoie haut et revient au centre entre chaque balle.",
  deplacements: "Plots aux 4 coins + 1 devant. Départ au centre, aller toucher un plot sur signal, revenir au centre en pas chassés.",
  parcours: "Échelle et cerceaux avant la zone de frappe : l'élève fait le parcours d'appuis puis frappe la balle lancée.",
  "jeu-balles": "Balles éparpillées dans le camp opposé, un cerceau-maison par équipe. Ramener une balle à la fois, la plus vite possible.",
  individuel: "Chaque enfant a son espace, sa raquette et sa balle. Travail de contrôle (jongles, dribbles, rattrapés).",
  match: "Jeu en simple sur tout le terrain du format, avec comptage simplifié adapté au niveau.",
  double: "Deux équipes de deux. Un joueur au fond, un au filet (ou les deux au fond pour débuter).",
  zones: "Le terrain est divisé en 3 bandes : au fond on défend, au milieu on construit, près du filet on attaque.",
  "essuie-glace": "Un plot au centre. Le coach alterne coup droit / revers ; l'élève revient toucher le plot entre chaque frappe.",
};

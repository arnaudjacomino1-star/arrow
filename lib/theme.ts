// =====================================================================
// Ambiance visuelle par rubrique (et par sport dans le catalogue)
// a / b = les 2 couleurs du décor · motif = dessin léger en fond
// =====================================================================

export type Motif = "rings" | "dots" | "grid" | "stripes" | "steps" | "rays" | "pulse" | "stars" | "court" | "track" | "plates" | "waves";
export type IconName =
  | "home" | "users" | "book" | "calendar" | "layers" | "trophy" | "heart" | "medal" | "apple" | "scale" | "moon"
  | "activity" | "shield" | "message" | "bell" | "video" | "user" | "flag" | "grid" | "racket" | "run" | "flame" | "dumbbell";

export interface SectionTheme {
  key: string;
  label: string;
  tagline: string;
  icon: IconName;
  a: string;
  b: string;
  motif: Motif;
}

const T = (key: string, label: string, tagline: string, icon: IconName, a: string, b: string, motif: Motif): SectionTheme => ({ key, label, tagline, icon, a, b, motif });

// Ordre = priorité (le chemin le plus précis d'abord)
export const SECTIONS: [string, SectionTheme][] = [
  ["/sports/tennis", T("tennis", "Tennis", "Matchs, classement et stats de terrain", "racket", "#84cc16", "#f97316", "court")],
  ["/sports/hyrox", T("hyrox", "Hyrox", "8 × 1 km + 8 stations : chaque seconde compte", "run", "#facc15", "#f97316", "stripes")],
  ["/sports/wods", T("wods", "WODs", "Les benchmarks pour mesurer ta progression", "flame", "#ef4444", "#f97316", "plates")],
  ["/sports/course", T("course", "Course", "Tes allures, calculées depuis ta VMA", "run", "#3b82f6", "#22d3ee", "track")],
  ["/club", T("club", "Club", "Plusieurs coachs, un seul espace", "flag", "#8b5cf6", "#f59e0b", "dots")],
  ["/tableau-de-bord", T("accueil", "Tableau de bord", "Ta journée en un coup d'œil", "home", "#7c3aed", "#dc2626", "rings")],
  ["/athletes", T("athletes", "Athlètes", "Ton équipe, en un regard", "users", "#8b5cf6", "#06b6d4", "dots")],
  ["/catalogue", T("catalogue", "Catalogue", "Tous les exercices, sport par sport", "book", "#a855f7", "#ef4444", "grid")],
  ["/seances", T("seances", "Séances", "Planifie, coche, progresse", "calendar", "#ef4444", "#f97316", "stripes")],
  ["/programmes", T("programmes", "Programmes", "Des cycles complets, prêts à lancer", "layers", "#6366f1", "#a855f7", "steps")],
  ["/records", T("records", "Records", "Chaque kilo et chaque seconde gagnés", "trophy", "#f59e0b", "#ef4444", "rays")],
  ["/defis", T("defis", "Défis", "À plusieurs, on va plus loin", "flame", "#ef4444", "#f59e0b", "rays")],
  ["/amis", T("amis", "Amis", "Leurs records, ta motivation", "users", "#f97316", "#ec4899", "stars")],
  ["/objectifs", T("objectifs", "Objectifs", "Vise, mesure, atteins", "flag", "#22c55e", "#f59e0b", "rays")],
  ["/badges", T("badges", "Badges", "Chaque séance compte", "medal", "#f59e0b", "#a855f7", "rays")],
  ["/rapport", T("rapport", "Rapport hebdo", "Ta semaine en un coup d'œil", "activity", "#38bdf8", "#22c55e", "stripes")],
  ["/calendrier", T("calendrier", "Planning du groupe", "Toutes les séances de tes athlètes", "grid", "#7c3aed", "#38bdf8", "stripes")],
  ["/forme", T("forme", "Forme", "Progresser sans se blesser", "heart", "#22c55e", "#06b6d4", "pulse")],
  ["/sports", T("sports", "Sports", "Les outils de chaque discipline", "medal", "#f97316", "#eab308", "stripes")],
  ["/nutrition", T("nutrition", "Nutrition", "Le carburant de tes performances", "apple", "#22c55e", "#eab308", "dots")],
  ["/corps", T("corps", "Corps", "Poids, mensurations, composition", "scale", "#ec4899", "#8b5cf6", "rings")],
  ["/sommeil", T("sommeil", "Sommeil", "La récupération commence la nuit", "moon", "#6366f1", "#0ea5e9", "stars")],
  ["/sante", T("sante", "Santé", "Montres, capteurs et Apple Santé", "activity", "#06b6d4", "#22c55e", "pulse")],
  ["/messages", T("messages", "Messages", "Coach ↔ athlète", "message", "#8b5cf6", "#ec4899", "waves")],
  ["/notifications", T("notifications", "Notifications", "Tout ce qui s'est passé", "bell", "#f59e0b", "#8b5cf6", "waves")],
  ["/videos", T("videos", "Vidéos", "Filme, ton coach corrige", "video", "#ef4444", "#8b5cf6", "waves")],
  ["/profil", T("profil", "Profil", "Ton compte, ta santé, tes coachs", "user", "#8b5cf6", "#dc2626", "rings")],
  ["/admin", T("admin", "Admin", "Rôles et liens coach ↔ athlète", "shield", "#64748b", "#8b5cf6", "grid")],
];

export const DEFAULT_THEME = T("arrow", "Arrow Athletics", "Plus loin, en mieux", "home", "#7c3aed", "#dc2626", "rings");

// Ambiance de chaque sport (catalogue filtré par sport)
export const SPORT_THEMES: Record<string, { a: string; b: string; motif: Motif; icon: IconName }> = {
  musculation: { a: "#8b5cf6", b: "#ef4444", motif: "plates", icon: "dumbbell" },
  crossfit: { a: "#ef4444", b: "#f97316", motif: "stripes", icon: "flame" },
  hyrox: { a: "#facc15", b: "#f97316", motif: "stripes", icon: "run" },
  "prepa-physique": { a: "#f97316", b: "#8b5cf6", motif: "steps", icon: "activity" },
  course: { a: "#3b82f6", b: "#22d3ee", motif: "track", icon: "run" },
  cardio: { a: "#ec4899", b: "#ef4444", motif: "pulse", icon: "heart" },
  "street-workout": { a: "#14b8a6", b: "#8b5cf6", motif: "grid", icon: "activity" },
  mobilite: { a: "#06b6d4", b: "#22c55e", motif: "waves", icon: "activity" },
  "force-sbd": { a: "#dc2626", b: "#7c3aed", motif: "plates", icon: "dumbbell" },
  halterophilie: { a: "#f59e0b", b: "#dc2626", motif: "plates", icon: "dumbbell" },
  ppg: { a: "#22c55e", b: "#f97316", motif: "dots", icon: "activity" },
  pps: { a: "#0ea5e9", b: "#f97316", motif: "steps", icon: "run" },
  tennis: { a: "#84cc16", b: "#f97316", motif: "court", icon: "racket" },
  football: { a: "#16a34a", b: "#facc15", motif: "grid", icon: "activity" },
  rugby: { a: "#15803d", b: "#7c2d12", motif: "stripes", icon: "shield" },
  basket: { a: "#f97316", b: "#7c2d12", motif: "rings", icon: "activity" },
  handball: { a: "#2563eb", b: "#f97316", motif: "grid", icon: "activity" },
  volley: { a: "#facc15", b: "#2563eb", motif: "dots", icon: "activity" },
  badminton: { a: "#22d3ee", b: "#84cc16", motif: "court", icon: "racket" },
  padel: { a: "#0ea5e9", b: "#a3e635", motif: "court", icon: "racket" },
  natation: { a: "#0284c7", b: "#22d3ee", motif: "waves", icon: "activity" },
  cyclisme: { a: "#eab308", b: "#dc2626", motif: "track", icon: "activity" },
  trail: { a: "#65a30d", b: "#92400e", motif: "steps", icon: "run" },
  ski: { a: "#38bdf8", b: "#e0f2fe", motif: "stars", icon: "activity" },
  combat: { a: "#b91c1c", b: "#111827", motif: "rays", icon: "flame" },
  escalade: { a: "#ea580c", b: "#57534e", motif: "steps", icon: "activity" },
  golf: { a: "#15803d", b: "#bef264", motif: "dots", icon: "flag" },
  athletisme: { a: "#dc2626", b: "#2563eb", motif: "track", icon: "run" },
};

export function themeFor(pathname: string, sport?: string | null): SectionTheme {
  const hit = SECTIONS.find(([p]) => pathname === p || pathname.startsWith(p + "/"));
  const base = hit ? hit[1] : DEFAULT_THEME;
  if (base.key === "catalogue" && sport && SPORT_THEMES[sport]) {
    const s = SPORT_THEMES[sport];
    return { ...base, ...s, tagline: base.tagline };
  }
  return base;
}

/** "#ef4444" → "239 68 68" (pour rgb(var(--accent) / 0.2)). */
export function rgbOf(hex: string) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

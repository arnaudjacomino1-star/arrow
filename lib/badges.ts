// =====================================================================
// Badges et séries : calculés à partir des données existantes
// (aucune table en plus : tout se recalcule à chaque affichage).
// =====================================================================
import { createClient } from "@/lib/supabase/server";
import { testType } from "@/lib/tests";
import { addDays, today } from "@/lib/utils";

export interface Badge {
  slug: string;
  icon: string;
  title: string;
  desc: string;
  family: string;
  current: number;
  target: number;
  earned: boolean;
}

export interface BadgeStats {
  sessions: number;
  sports: number;
  dayStreak: number;
  bestDayStreak: number;
  weekStreak: number;
  bestWeekStreak: number;
  tests: number;
  testTypes: number;
  prs: number;
  wellnessStreak: number;
  wellness: number;
  sleepNights: number;
  foodDays: number;
  wods: number;
  hyrox: number;
  matches: number;
}

const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

/** Série de jours consécutifs : la meilleure, et l'actuelle (qui peut finir aujourd'hui ou hier). */
function dayStreaks(dates: string[]) {
  const set = new Set(dates);
  const sorted = Array.from(set).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  let cur = 0;
  let d = set.has(today()) ? today() : addDays(today(), -1);
  while (set.has(d)) {
    cur++;
    d = addDays(d, -1);
  }
  return { cur, best };
}

/** Semaines consécutives avec au moins `min` séances. */
function weekStreaks(dates: string[], min = 2) {
  const perWeek = new Map<string, number>();
  dates.forEach((d) => perWeek.set(mondayOf(d), (perWeek.get(mondayOf(d)) ?? 0) + 1));
  const ok = new Set(Array.from(perWeek.entries()).filter(([, n]) => n >= min).map(([w]) => w));
  const weeks = Array.from(ok).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const w of weeks) {
    run = prev && addDays(prev, 7) === w ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  // semaine en cours pas encore validée : on part de la semaine précédente
  let w = ok.has(mondayOf(today())) ? mondayOf(today()) : addDays(mondayOf(today()), -7);
  let cur = 0;
  while (ok.has(w)) {
    cur++;
    w = addDays(w, -7);
  }
  return { cur, best };
}

export async function badgeStats(supabase: ReturnType<typeof createClient>, userId: string): Promise<BadgeStats> {
  const [s, t, w, sl, f, wo, hy, tm] = await Promise.all([
    supabase.from("workout_sessions").select("date, sport").eq("user_id", userId).eq("status", "faite"),
    supabase.from("performance_tests").select("test_type, value, date").eq("user_id", userId).order("date"),
    supabase.from("wellness_logs").select("date").eq("user_id", userId),
    supabase.from("sleep_logs").select("date").eq("user_id", userId),
    supabase.from("food_logs").select("date").eq("user_id", userId),
    supabase.from("wod_scores").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("hyrox_sims").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("tennis_matches").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  const sessions = (s.data ?? []) as { date: string; sport: string | null }[];
  const dates = sessions.map((x) => x.date);
  const ds = dayStreaks(dates);
  const ws = weekStreaks(dates);

  // Records battus : un test meilleur que le précédent du même type
  const tests = (t.data ?? []) as { test_type: string; value: number; date: string }[];
  const best = new Map<string, number>();
  let prs = 0;
  for (const x of tests) {
    const v = Number(x.value);
    const higher = testType(x.test_type).higherIsBetter;
    const b = best.get(x.test_type);
    if (b != null && (higher ? v > b : v < b)) prs++;
    if (b == null || (higher ? v > b : v < b)) best.set(x.test_type, v);
  }
  const wellDates = ((w.data ?? []) as { date: string }[]).map((x) => x.date);

  return {
    sessions: sessions.length,
    sports: new Set(sessions.map((x) => x.sport).filter(Boolean)).size,
    dayStreak: ds.cur,
    bestDayStreak: ds.best,
    weekStreak: ws.cur,
    bestWeekStreak: ws.best,
    tests: tests.length,
    testTypes: best.size,
    prs,
    wellnessStreak: dayStreaks(wellDates).best,
    wellness: new Set(wellDates).size,
    sleepNights: new Set(((sl.data ?? []) as { date: string }[]).map((x) => x.date)).size,
    foodDays: new Set(((f.data ?? []) as { date: string }[]).map((x) => x.date)).size,
    wods: wo.count ?? 0,
    hyrox: hy.count ?? 0,
    matches: tm.count ?? 0,
  };
}

export function computeBadges(st: BadgeStats): Badge[] {
  const b = (slug: string, icon: string, title: string, desc: string, family: string, current: number, target: number): Badge => ({
    slug, icon, title, desc, family, current: Math.min(current, target), target, earned: current >= target,
  });
  return [
    b("seance-1", "🎬", "C'est parti", "Ta première séance faite", "Séances", st.sessions, 1),
    b("seance-10", "💪", "Régulier", "10 séances faites", "Séances", st.sessions, 10),
    b("seance-25", "🔥", "Motivé", "25 séances faites", "Séances", st.sessions, 25),
    b("seance-50", "🏅", "Assidu", "50 séances faites", "Séances", st.sessions, 50),
    b("seance-100", "🏆", "Centurion", "100 séances faites", "Séances", st.sessions, 100),
    b("seance-250", "👑", "Légende", "250 séances faites", "Séances", st.sessions, 250),
    b("jours-3", "📆", "3 jours d'affilée", "Une séance 3 jours de suite", "Séries", st.bestDayStreak, 3),
    b("jours-7", "⚡", "Semaine parfaite", "Une séance 7 jours de suite", "Séries", st.bestDayStreak, 7),
    b("semaines-4", "📈", "Un mois solide", "4 semaines de suite avec au moins 2 séances", "Séries", st.bestWeekStreak, 4),
    b("semaines-12", "🧱", "Un trimestre solide", "12 semaines de suite avec au moins 2 séances", "Séries", st.bestWeekStreak, 12),
    b("semaines-26", "🗓️", "Six mois sans lâcher", "26 semaines de suite avec au moins 2 séances", "Séries", st.bestWeekStreak, 26),
    b("test-1", "📏", "Premier test", "Ton premier résultat enregistré dans Records", "Records", st.tests, 1),
    b("tests-5", "🧪", "Bien mesuré", "5 tests différents réalisés", "Records", st.testTypes, 5),
    b("tests-12", "🔬", "Profil complet", "12 tests différents réalisés", "Records", st.testTypes, 12),
    b("pr-1", "🚀", "Record battu", "Battre un de tes résultats précédents", "Records", st.prs, 1),
    b("pr-10", "🌟", "Machine à records", "10 records battus", "Records", st.prs, 10),
    b("sports-3", "🎯", "Polyvalent", "Des séances dans 3 sports différents", "Polyvalence", st.sports, 3),
    b("sports-5", "🧭", "Athlète complet", "Des séances dans 5 sports différents", "Polyvalence", st.sports, 5),
    b("forme-7", "💚", "À l'écoute", "Remplir sa forme du jour 7 jours de suite", "Récupération", st.wellnessStreak, 7),
    b("forme-30", "🩺", "Connais-toi", "30 jours de forme renseignés", "Récupération", st.wellness, 30),
    b("sommeil-7", "😴", "Bon dormeur", "7 nuits notées", "Récupération", st.sleepNights, 7),
    b("nutrition-7", "🥗", "Bien nourri", "7 jours de repas notés", "Récupération", st.foodDays, 7),
    b("wod-1", "🏋️", "Premier WOD", "Un WOD de référence enregistré", "Sports", st.wods, 1),
    b("wod-10", "🦾", "WOD addict", "10 WODs de référence enregistrés", "Sports", st.wods, 10),
    b("hyrox-1", "🛷", "Hyrox ready", "Une simulation Hyrox enregistrée", "Sports", st.hyrox, 1),
    b("tennis-1", "🎾", "Premier match", "Un match de tennis enregistré", "Sports", st.matches, 1),
    b("tennis-10", "🏟️", "Compétiteur", "10 matchs de tennis enregistrés", "Sports", st.matches, 10),
  ];
}

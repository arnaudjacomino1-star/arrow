/**
 * Lecture de l'export Apple Santé (export.xml), ligne par ligne.
 * Tout se fait dans le navigateur : seuls des résumés par jour sont envoyés au serveur.
 */

export interface HealthDay {
  date: string;
  steps: number | null;
  active_kcal: number | null;
  resting_hr: number | null;
  hrv: number | null;
  vo2max: number | null;
  glucose_avg: number | null;
  glucose_min: number | null;
  glucose_max: number | null;
  glucose_tir: number | null;
  weight_kg: number | null;
  body_fat_pct: number | null;
}

export interface HealthSleep {
  date: string; // date du réveil
  bedtime: string; // HH:MM
  wake_time: string; // HH:MM
  duration_min: number;
}

export interface HealthWorkout {
  start: string; // "2026-11-30 07:12:45 +0100"
  date: string;
  title: string;
  sport: string | null;
  duration_min: number;
  kcal: number | null;
  distance_km: number | null;
  source: string;
}

export interface HealthImportResult {
  days: HealthDay[];
  sleeps: HealthSleep[];
  workouts: HealthWorkout[];
  sources: string[];
}

const WORKOUT_TYPES: Record<string, [string, string | null]> = {
  Running: ["Course", "course"],
  Walking: ["Marche", "cardio"],
  Hiking: ["Randonnée", "cardio"],
  Cycling: ["Vélo", "cardio"],
  TraditionalStrengthTraining: ["Musculation", "musculation"],
  FunctionalStrengthTraining: ["Renforcement fonctionnel", "musculation"],
  HighIntensityIntervalTraining: ["HIIT", "crossfit"],
  CrossTraining: ["Cross training", "crossfit"],
  MixedCardio: ["Cardio", "cardio"],
  Tennis: ["Tennis", "tennis"],
  Rowing: ["Rameur", "cardio"],
  Swimming: ["Natation", "cardio"],
  Yoga: ["Yoga", "mobilite"],
  Flexibility: ["Mobilité", "mobilite"],
  CoreTraining: ["Gainage", "ppg"],
  Elliptical: ["Elliptique", "cardio"],
  StairClimbing: ["Escaliers", "cardio"],
  JumpRope: ["Corde à sauter", "cardio"],
  Boxing: ["Boxe", "cardio"],
  Pilates: ["Pilates", "mobilite"],
  Cooldown: ["Retour au calme", "mobilite"],
  PreparationAndRecovery: ["Récupération", "mobilite"],
};

const ATTR_RE = /([A-Za-z]+)="([^"]*)"/g;
function attrs(line: string): Record<string, string> {
  const out: Record<string, string> = {};
  let m: RegExpExecArray | null;
  ATTR_RE.lastIndex = 0;
  while ((m = ATTR_RE.exec(line))) out[m[1]] = m[2];
  return out;
}

/** "2026-11-30 07:12:45 +0100" → timestamp (ms) */
function toMs(d: string): number {
  const iso = `${d.slice(0, 10)}T${d.slice(11, 19)}${d.slice(20, 23)}:${d.slice(23, 25)}`;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : Date.parse(d);
}

const r1 = (n: number) => Math.round(n * 10) / 10;

type Avg = { sum: number; n: number };
interface DayAcc {
  stepsBySource: Map<string, number>;
  kcalBySource: Map<string, number>;
  rhr: Avg;
  hrv: Avg;
  vo2: number | null;
  glu: { sum: number; n: number; min: number; max: number; inRange: number };
  weight: { t: number; v: number } | null;
  fat: { t: number; v: number } | null;
}

export class AppleHealthParser {
  private days = new Map<string, DayAcc>();
  private sleep = new Map<string, Map<string, { start: number; end: number }[]>>(); // date -> source -> segments
  private bedRange = new Map<string, { start: string; end: string; startMs: number; endMs: number }>();
  private workouts: HealthWorkout[] = [];
  private current: (HealthWorkout & { endMs: number; startMs: number }) | null = null;
  private sources = new Set<string>();

  constructor(private since: string) {}

  private day(date: string): DayAcc {
    let d = this.days.get(date);
    if (!d) {
      d = {
        stepsBySource: new Map(),
        kcalBySource: new Map(),
        rhr: { sum: 0, n: 0 },
        hrv: { sum: 0, n: 0 },
        vo2: null,
        glu: { sum: 0, n: 0, min: Infinity, max: -Infinity, inRange: 0 },
        weight: null,
        fat: null,
      };
      this.days.set(date, d);
    }
    return d;
  }

  feedLine(raw: string) {
    const line = raw.trim();
    if (!line) return;

    if (this.current) {
      if (line.startsWith("<WorkoutStatistics")) {
        const a = attrs(line);
        const sum = Number(a.sum);
        if (Number.isFinite(sum)) {
          if (a.type?.endsWith("ActiveEnergyBurned")) this.current.kcal = Math.round(a.unit === "kJ" ? sum / 4.184 : sum);
          if (a.type?.includes("Distance")) this.current.distance_km = r1(a.unit === "mi" ? sum * 1.609 : a.unit === "m" ? sum / 1000 : sum);
        }
        return;
      }
      if (line.startsWith("</Workout")) {
        this.pushWorkout();
        return;
      }
    }

    if (line.startsWith("<Record ")) return this.record(attrs(line));
    if (line.startsWith("<Workout ")) {
      const a = attrs(line);
      const start = a.startDate;
      if (!start || start.slice(0, 10) < this.since) return;
      const key = (a.workoutActivityType ?? "").replace("HKWorkoutActivityType", "");
      const [title, sport] = WORKOUT_TYPES[key] ?? [key.replace(/([a-z])([A-Z])/g, "$1 $2") || "Séance", null];
      let dur = Number(a.duration);
      if (a.durationUnit === "s") dur = dur / 60;
      if (a.durationUnit === "hr" || a.durationUnit === "h") dur = dur * 60;
      const kcal = a.totalEnergyBurned ? Math.round(Number(a.totalEnergyBurned)) : null;
      const dist = a.totalDistance ? r1(Number(a.totalDistance) * (a.totalDistanceUnit === "mi" ? 1.609 : 1)) : null;
      this.current = {
        start,
        date: start.slice(0, 10),
        title,
        sport,
        duration_min: Math.round(Number.isFinite(dur) ? dur : 0),
        kcal: Number.isFinite(kcal as number) ? kcal : null,
        distance_km: Number.isFinite(dist as number) ? dist : null,
        source: a.sourceName ?? "Apple Santé",
        startMs: toMs(start),
        endMs: a.endDate ? toMs(a.endDate) : toMs(start) + (dur || 0) * 60000,
      };
      this.sources.add(this.current.source);
      if (line.endsWith("/>")) this.pushWorkout();
    }
  }

  private pushWorkout() {
    if (this.current) this.workouts.push(this.current);
    this.current = null;
  }

  private record(a: Record<string, string>) {
    const type = a.type ?? "";
    const start = a.startDate ?? "";
    const end = a.endDate ?? start;
    const date = start.slice(0, 10);
    const source = a.sourceName ?? "?";

    if (type === "HKCategoryTypeIdentifierSleepAnalysis") {
      const wakeDate = end.slice(0, 10);
      if (wakeDate < this.since) return;
      const sh = Number(start.slice(11, 13));
      const eh = Number(end.slice(11, 13));
      if (sh >= 10 && eh >= 10 && eh < 20) return; // sieste en journée
      const s = toMs(start);
      const e = toMs(end);
      if (!(e > s)) return;
      const v = a.value ?? "";
      const range = this.bedRange.get(wakeDate);
      if (!range) {
        this.bedRange.set(wakeDate, { start, end, startMs: s, endMs: e });
      } else {
        if (s < range.startMs) {
          range.start = start;
          range.startMs = s;
        }
        if (e > range.endMs) {
          range.end = end;
          range.endMs = e;
        }
      }
      if (v.includes("Asleep")) {
        let bySource = this.sleep.get(wakeDate);
        if (!bySource) this.sleep.set(wakeDate, (bySource = new Map()));
        const list = bySource.get(source) ?? [];
        list.push({ start: s, end: e });
        bySource.set(source, list);
        this.sources.add(source);
      }
      return;
    }

    if (!date || date < this.since) return;
    const value = Number(a.value);
    if (!Number.isFinite(value)) return;
    const unit = a.unit ?? "";

    switch (type) {
      case "HKQuantityTypeIdentifierStepCount": {
        const d = this.day(date);
        d.stepsBySource.set(source, (d.stepsBySource.get(source) ?? 0) + value);
        break;
      }
      case "HKQuantityTypeIdentifierActiveEnergyBurned": {
        const d = this.day(date);
        const kcal = unit === "kJ" ? value / 4.184 : value;
        d.kcalBySource.set(source, (d.kcalBySource.get(source) ?? 0) + kcal);
        break;
      }
      case "HKQuantityTypeIdentifierRestingHeartRate": {
        const d = this.day(date);
        d.rhr.sum += value;
        d.rhr.n++;
        break;
      }
      case "HKQuantityTypeIdentifierHeartRateVariabilitySDNN": {
        const d = this.day(date);
        d.hrv.sum += value;
        d.hrv.n++;
        break;
      }
      case "HKQuantityTypeIdentifierVO2Max":
        this.day(date).vo2 = value;
        break;
      case "HKQuantityTypeIdentifierBloodGlucose": {
        const mg = unit.startsWith("mmol") ? value * 18.0156 : value;
        const g = this.day(date).glu;
        g.sum += mg;
        g.n++;
        g.min = Math.min(g.min, mg);
        g.max = Math.max(g.max, mg);
        if (mg >= 70 && mg <= 180) g.inRange++;
        break;
      }
      case "HKQuantityTypeIdentifierBodyMass": {
        const kg = unit === "lb" ? value * 0.45359237 : unit === "g" ? value / 1000 : value;
        const d = this.day(date);
        const t = toMs(start);
        if (!d.weight || t >= d.weight.t) d.weight = { t, v: kg };
        break;
      }
      case "HKQuantityTypeIdentifierBodyFatPercentage": {
        const pct = value <= 1 ? value * 100 : value;
        const d = this.day(date);
        const t = toMs(start);
        if (!d.fat || t >= d.fat.t) d.fat = { t, v: pct };
        break;
      }
      default:
        return;
    }
    this.sources.add(source);
  }

  result(): HealthImportResult {
    this.pushWorkout();
    const days: HealthDay[] = [];
    this.days.forEach((d, date) => {
      const steps = d.stepsBySource.size ? Math.max(...Array.from(d.stepsBySource.values())) : null;
      const kcal = d.kcalBySource.size ? Math.max(...Array.from(d.kcalBySource.values())) : null;
      days.push({
        date,
        steps: steps != null ? Math.round(steps) : null,
        active_kcal: kcal != null ? Math.round(kcal) : null,
        resting_hr: d.rhr.n ? r1(d.rhr.sum / d.rhr.n) : null,
        hrv: d.hrv.n ? r1(d.hrv.sum / d.hrv.n) : null,
        vo2max: d.vo2 != null ? r1(d.vo2) : null,
        glucose_avg: d.glu.n ? r1(d.glu.sum / d.glu.n) : null,
        glucose_min: d.glu.n ? r1(d.glu.min) : null,
        glucose_max: d.glu.n ? r1(d.glu.max) : null,
        glucose_tir: d.glu.n ? r1((d.glu.inRange / d.glu.n) * 100) : null,
        weight_kg: d.weight ? Math.round(d.weight.v * 100) / 100 : null,
        body_fat_pct: d.fat ? r1(d.fat.v) : null,
      });
    });
    days.sort((a, b) => (a.date < b.date ? -1 : 1));

    // Sommeil : on garde la source qui a enregistré le plus de sommeil (évite les doublons iPhone + Watch)
    const sleeps: HealthSleep[] = [];
    this.sleep.forEach((bySource, date) => {
      let best = 0;
      bySource.forEach((segs) => {
        const sorted = [...segs].sort((a, b) => a.start - b.start);
        let total = 0;
        let curS = -1;
        let curE = -1;
        for (const s of sorted) {
          if (s.start > curE) {
            if (curE > curS) total += curE - curS;
            curS = s.start;
            curE = s.end;
          } else curE = Math.max(curE, s.end);
        }
        if (curE > curS) total += curE - curS;
        best = Math.max(best, total);
      });
      const range = this.bedRange.get(date);
      const minutes = Math.round(best / 60000);
      if (minutes >= 60 && range) {
        sleeps.push({ date, bedtime: range.start.slice(11, 16), wake_time: range.end.slice(11, 16), duration_min: minutes });
      }
    });
    sleeps.sort((a, b) => (a.date < b.date ? -1 : 1));

    // Séances : on supprime les doublons (même séance enregistrée par la Watch et par Strava, Garmin…)
    const ws = this.workouts.map((w) => ({ ...w, s: toMs(w.start) })).sort((a, b) => a.s - b.s);
    const kept: typeof ws = [];
    for (const w of ws) {
      const prev = kept[kept.length - 1];
      const wEnd = w.s + w.duration_min * 60000;
      if (prev) {
        const pEnd = prev.s + prev.duration_min * 60000;
        const overlap = Math.min(wEnd, pEnd) - Math.max(w.s, prev.s);
        const shorter = Math.min(w.duration_min, prev.duration_min) * 60000;
        if (shorter > 0 && overlap > shorter * 0.5) {
          if (w.duration_min > prev.duration_min) kept[kept.length - 1] = w;
          continue;
        }
      }
      kept.push(w);
    }
    const workouts: HealthWorkout[] = kept
      .filter((w) => w.duration_min >= 3)
      .map((w) => ({
        start: w.start,
        date: w.date,
        title: w.title,
        sport: w.sport,
        duration_min: w.duration_min,
        kcal: w.kcal,
        distance_km: w.distance_km,
        source: w.source,
      }));

    return { days, sleeps, workouts, sources: Array.from(this.sources).sort() };
  }
}

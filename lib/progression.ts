import { estimate1RMFromSet } from "./strength";
import type { SetLog } from "./types";

export type HistRow = { name: string; date: string; session_id: string; set_logs: SetLog[] | null };

export interface SessionStat {
  date: string;
  session_id: string;
  e1rm: number | null;
  top: number | null; // charge max
  tonnage: number; // Σ charge × reps
  reps: number;
  sets: number;
}

/** Statistiques d'un exercice séance par séance (séries cochées uniquement). */
export function exerciseStats(rows: HistRow[]): SessionStat[] {
  const by = new Map<string, SessionStat>();
  for (const r of rows) {
    const k = r.session_id;
    const st = by.get(k) ?? { date: r.date, session_id: k, e1rm: null, top: null, tonnage: 0, reps: 0, sets: 0 };
    for (const s of r.set_logs ?? []) {
      if (!s.done) continue;
      const load = Number(s.load);
      const reps = Number(s.reps);
      if (reps > 0) {
        st.reps += reps;
        st.sets += 1;
      }
      if (load > 0 && reps > 0) {
        st.tonnage += load * reps;
        st.top = Math.max(st.top ?? 0, load);
        const e = estimate1RMFromSet(load, reps, s.rpe ? Number(s.rpe) : null);
        if (e) st.e1rm = Math.max(st.e1rm ?? 0, Math.round(e * 2) / 2);
      }
    }
    by.set(k, st);
  }
  return Array.from(by.values()).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Records de répétitions : charge max réalisée pour au moins N reps. */
export function repMaxes(rows: HistRow[], targets = [1, 2, 3, 5, 8, 10, 12]) {
  return targets.map((n) => {
    let best: { load: number; date: string } | null = null;
    for (const r of rows)
      for (const s of r.set_logs ?? []) {
        if (!s.done) continue;
        const load = Number(s.load);
        if (Number(s.reps) >= n && load > 0 && (!best || load > best.load)) best = { load, date: r.date };
      }
    return { reps: n, best };
  });
}

/** Meilleur 1RM estimé d'une liste de séries. */
export function bestE1rm(logs: SetLog[] | null | undefined): number | null {
  let b: number | null = null;
  for (const s of logs ?? []) {
    if (!s.done) continue;
    const e = estimate1RMFromSet(Number(s.load), Number(s.reps), s.rpe ? Number(s.rpe) : null);
    if (e && (b == null || e > b)) b = e;
  }
  return b;
}

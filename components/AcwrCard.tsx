import { acwr, weeklyLoads } from "@/lib/load";
import { formatDate } from "@/lib/utils";

type S = { date: string; status: string; rpe: number | null; duration_min: number | null };

// Charge aiguë / chronique (ACWR) + charge des 8 dernières semaines.
export function AcwrCard({ sessions, today, title = "Charge d'entraînement (ACWR)" }: { sessions: S[]; today: string; title?: string }) {
  const a = acwr(sessions, today);
  const weeks = weeklyLoads(sessions, today);
  const max = Math.max(1, ...weeks.map((w) => w.load));
  const pos = a.ratio != null ? Math.min(100, (a.ratio / 2) * 100) : null;
  return (
    <div className="card space-y-3">
      <h2 className="card-title">{title}</h2>
      <div className="flex flex-wrap items-end gap-4">
        <p className="font-display text-5xl font-bold" style={{ color: a.zone.color }}>{a.ratio ?? "—"}</p>
        <div className="pb-1">
          <p className="font-semibold" style={{ color: a.zone.color }}>{a.zone.label}</p>
          <p className="text-xs text-zinc-400">7 j : {a.acute} UA · moyenne 4 sem. : {a.chronic} UA</p>
        </div>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full" style={{ background: "linear-gradient(90deg,#3b82f6 0 40%,#22c55e 40% 65%,#f59e0b 65% 75%,#ef4444 75% 100%)" }}>
        {pos != null && <span className="absolute top-0 h-3 w-1.5 -translate-x-1/2 rounded bg-white shadow" style={{ left: `${pos}%` }} />}
      </div>
      <div className="flex justify-between text-[10px] text-zinc-500"><span>0</span><span>0,8</span><span>1,3</span><span>1,5</span><span>2</span></div>
      <p className="text-xs text-zinc-400">{a.zone.tip}</p>
      <div className="flex h-24 items-end gap-1.5 pt-2">
        {weeks.map((w) => (
          <div key={w.start} className="flex flex-1 flex-col items-center gap-1" title={`${w.load} UA · ${w.count} séance(s)`}>
            <div className="w-full rounded-t bg-gradient-to-t from-violet-600 to-arrow-500" style={{ height: `${Math.max(2, (w.load / max) * 70)}px` }} />
            <span className="text-[9px] text-zinc-500">{formatDate(w.start)}</span>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-zinc-500">Charge = RPE × durée des séances « faites ». Zone idéale entre 0,8 et 1,3.</p>
    </div>
  );
}

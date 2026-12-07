import { saveWellness } from "@/app/(app)/forme/actions";
import { WELLNESS_ITEMS, type Wellness } from "@/lib/load";
import { today } from "@/lib/utils";

// Questionnaire du matin : 5 notes de 1 à 5, en un clic chacune.
export function WellnessForm({ current, back = "/forme", compact = false }: { current?: Partial<Wellness> | null; back?: string; compact?: boolean }) {
  return (
    <form action={saveWellness} className="space-y-3">
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="date" value={today()} />
      {WELLNESS_ITEMS.map((it) => (
        <div key={it.key}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="font-semibold">{it.label}</span>
            {!compact && <span className="text-xs text-zinc-500">1 = {it.low} · 5 = {it.high}</span>}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className={`flex h-10 cursor-pointer items-center justify-center rounded-lg border border-night-600 font-display text-lg font-bold has-[:checked]:text-night-950 ${
                  n <= 2 ? "has-[:checked]:border-arrow-500 has-[:checked]:bg-arrow-500" : n === 3 ? "has-[:checked]:border-amber-400 has-[:checked]:bg-amber-400" : "has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-500"
                }`}
              >
                <input type="radio" name={it.key} value={n} defaultChecked={current?.[it.key] === n} className="sr-only" required />
                {n}
              </label>
            ))}
          </div>
        </div>
      ))}
      <input className="input" name="pain" placeholder="Une douleur ? (zone, intensité /10)" defaultValue={current?.pain ?? ""} />
      {!compact && <input className="input" name="note" placeholder="Un mot pour ton coach (facultatif)" defaultValue={current?.note ?? ""} />}
      <button className="btn-primary w-full">Enregistrer ma forme</button>
    </form>
  );
}

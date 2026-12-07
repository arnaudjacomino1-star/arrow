import { addTest, deleteTest } from "@/app/(app)/records/actions";
import { LineChart } from "@/components/LineChart";
import { TEST_CATEGORIES, TEST_TYPES, formatTestValue, testType, type TestType } from "@/lib/tests";
import { formatDate, today } from "@/lib/utils";

export interface TestRow {
  id: string;
  test_type: string;
  label: string | null;
  value: number;
  date: string;
  notes: string | null;
}

interface Group {
  key: string;
  type: TestType;
  name: string;
  rows: TestRow[];
  best: TestRow;
  last: TestRow;
}

export function groupTests(rows: TestRow[]): Group[] {
  const map = new Map<string, TestRow[]>();
  for (const r of rows) {
    const key = r.test_type === "custom" ? `custom:${r.label ?? ""}` : r.test_type;
    map.set(key, [...(map.get(key) ?? []), r]);
  }
  const groups: Group[] = [];
  map.forEach((list, key) => {
    const type = testType(list[0].test_type);
    const sorted = [...list].sort((a, b) => (a.date < b.date ? -1 : 1));
    const best = sorted.reduce((b, r) => (type.higherIsBetter ? (Number(r.value) > Number(b.value) ? r : b) : Number(r.value) < Number(b.value) ? r : b));
    groups.push({ key, type, name: type.slug === "custom" ? list[0].label ?? "Test" : type.label, rows: sorted, best, last: sorted[sorted.length - 1] });
  });
  const order = (g: Group) => TEST_TYPES.findIndex((t) => t.slug === g.type.slug);
  return groups.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

export function AddTestForm({ userId, back }: { userId?: string; back: string }) {
  return (
    <form action={addTest} className="card space-y-3">
      {userId && <input type="hidden" name="user_id" value={userId} />}
      <input type="hidden" name="back" value={back} />
      <h2 className="card-title">Nouveau résultat</h2>
      <select className="input" name="test_type" required defaultValue="">
        <option value="" disabled>Choisir le test…</option>
        {TEST_CATEGORIES.map((c) => (
          <optgroup key={c} label={c}>
            {TEST_TYPES.filter((t) => t.category === c).map((t) => (
              <option key={t.slug} value={t.slug}>{t.label}{t.unit ? ` (${t.unit})` : t.kind === "time" ? " (temps)" : ""}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <input className="input" name="label" placeholder="Nom du test (seulement pour « Autre test »)" />
      <div className="grid grid-cols-2 gap-2">
        <input className="input" name="value" required placeholder="120 · 21:30 · 17,5" />
        <input className="input" name="date" type="date" defaultValue={today()} />
      </div>
      <input className="input" name="notes" placeholder="Notes (conditions, ressenti…)" />
      <p className="text-xs text-zinc-500">Temps : écris <b>21:30</b> (min:s) ou <b>1:42:05</b> (h:min:s).</p>
      <button className="btn-primary w-full">Enregistrer</button>
    </form>
  );
}

export function RecordsBoard({ rows, back, compact = false }: { rows: TestRow[]; back: string; compact?: boolean }) {
  const groups = groupTests(rows);
  if (groups.length === 0) {
    return <div className="card text-sm text-zinc-500">Aucun record ni test enregistré pour l&apos;instant.</div>;
  }

  if (compact) {
    return (
      <div className="card">
        <h2 className="card-title">Records & tests</h2>
        <table className="table mt-3">
          <thead><tr><th>Test</th><th>Record</th><th>Dernier</th></tr></thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.key}>
                <td className="font-semibold">{g.name}</td>
                <td className="text-arrow-400">{formatTestValue(g.type, Number(g.best.value))} <span className="text-xs text-zinc-500">{formatDate(g.best.date)}</span></td>
                <td className="text-zinc-400">{formatTestValue(g.type, Number(g.last.value))} <span className="text-xs text-zinc-500">{formatDate(g.last.date)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {groups.map((g) => {
        const first = g.rows[0];
        const delta = Number(g.last.value) - Number(first.value);
        const improved = g.rows.length > 1 && (g.type.higherIsBetter ? delta > 0 : delta < 0);
        return (
          <div key={g.key} className="card">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-wider text-zinc-500">{g.type.category}</p>
                <h3 className="font-display text-xl font-bold uppercase tracking-wide">{g.name}</h3>
              </div>
              <div className="text-right">
                <p className="text-xs text-zinc-500">Record 🏆</p>
                <p className="font-display text-2xl font-bold text-arrow-400">{formatTestValue(g.type, Number(g.best.value))}</p>
                <p className="text-xs text-zinc-500">{formatDate(g.best.date, { day: "numeric", month: "short", year: "numeric" })}</p>
              </div>
            </div>
            {g.rows.length > 1 && (
              <>
                <div className="mt-3">
                  <LineChart
                    points={g.rows.map((r) => ({ date: r.date, value: Number(r.value) }))}
                    unit={g.type.kind === "time" ? "s" : g.type.unit}
                    color={improved ? "#22c55e" : "#8b5cf6"}
                    decimals={g.type.kind === "time" ? 0 : 1}
                    height={150}
                  />
                </div>
                <p className={`text-xs ${improved ? "text-emerald-400" : "text-zinc-500"}`}>
                  Depuis le premier test : {g.type.kind === "time" ? `${delta > 0 ? "+" : "−"}${formatTestValue(g.type, Math.abs(delta))}` : `${delta > 0 ? "+" : ""}${formatTestValue(g.type, delta)}`}
                </p>
              </>
            )}
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-zinc-400">Historique ({g.rows.length})</summary>
              <ul className="mt-2 divide-y divide-night-700 text-sm">
                {[...g.rows].reverse().map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-1.5">
                    <span>
                      <span className={r.id === g.best.id ? "font-semibold text-arrow-400" : ""}>{formatTestValue(g.type, Number(r.value))}</span>
                      <span className="text-zinc-500"> · {formatDate(r.date, { day: "numeric", month: "short", year: "2-digit" })}</span>
                      {r.notes && <span className="text-zinc-500"> · {r.notes}</span>}
                    </span>
                    <form action={deleteTest}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="back" value={back} />
                      <button className="text-xs text-zinc-500 hover:text-arrow-400">✕</button>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        );
      })}
    </div>
  );
}

import Link from "next/link";
import { coachAlerts } from "@/lib/alerts";
import { requireStaff } from "@/lib/auth";
import { wellnessColor } from "@/lib/load";
import { myPeople } from "@/lib/people";

export default async function AlertesPage() {
  const { supabase, user } = await requireStaff();
  const { athletes } = await myPeople(supabase, user.id, true);
  const alerts = await coachAlerts(supabase, athletes);
  const urgent = alerts.filter((a) => a.level === 2);
  const watch = alerts.filter((a) => a.level === 1);
  const ok = alerts.filter((a) => a.level === 0);

  const Block = ({ title, list, color }: { title: string; list: typeof alerts; color: string }) =>
    list.length ? (
      <div className="space-y-3">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.2em]" style={{ color }}>{title} ({list.length})</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((a) => (
            <div key={a.id} className="card" style={{ borderLeft: `4px solid ${color}` }}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Link href={`/athletes/${a.id}`} className="font-display text-lg font-bold text-white hover:underline">{a.name}</Link>
                <div className="flex gap-3 text-xs text-zinc-400">
                  <span>Forme : <span style={{ color: wellnessColor(a.wellness).color }}>{a.wellness != null ? `${a.wellness} %` : "—"}</span></span>
                  <span>ACWR : {a.acwr ?? "—"}</span>
                </div>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {a.items.map((i, k) => <li key={k} className={i.level === 2 ? "text-red-300" : "text-amber-200"}>{i.icon} {i.text}</li>)}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/messages/${a.id}`} className="btn-ghost text-sm">💬 Écrire</Link>
                <Link href={`/rapport?u=${a.id}`} className="btn-ghost text-sm">📊 Sa semaine</Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <div className="space-y-6">
      <Link href="/athletes" className="text-sm text-zinc-400 hover:text-white">← Mes athlètes</Link>
      <div>
        <h1 className="h1">Alertes du jour</h1>
        <p className="text-sm text-zinc-400">Forme du matin, douleurs, blessures, charge, séances manquées et inactivité : qui surveiller aujourd&apos;hui.</p>
      </div>
      {athletes.length === 0 && <div className="card text-sm text-zinc-400">Aucun athlète suivi.</div>}
      {athletes.length > 0 && !urgent.length && !watch.length && <div className="card text-emerald-300">✅ Rien à signaler : tout le monde va bien aujourd&apos;hui.</div>}
      <Block title="🚨 Urgent" list={urgent} color="#ef4444" />
      <Block title="👀 À surveiller" list={watch} color="#f59e0b" />
      {ok.length > 0 && (
        <div>
          <h2 className="mb-2 font-display text-sm font-semibold uppercase tracking-[0.2em] text-emerald-400">✅ RAS ({ok.length})</h2>
          <p className="text-sm text-zinc-400">{ok.map((a) => a.name).join(" · ")}</p>
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { moveSession } from "@/app/(app)/calendrier/actions";

export interface CalSession { id: string; user_id: string; title: string; date: string; status: string; duration_min: number | null }
export interface CalAthlete { id: string; full_name: string | null }

const STATUS: Record<string, string> = {
  faite: "border-emerald-500/60 bg-emerald-500/15 text-emerald-100",
  prevue: "border-sky-500/50 bg-sky-500/10 text-sky-100",
  annulee: "border-zinc-600 bg-zinc-800/50 text-zinc-400 line-through",
};

export function GroupCalendar({ days, athletes, sessions, todayISO }: { days: string[]; athletes: CalAthlete[]; sessions: CalSession[]; todayISO: string }) {
  const router = useRouter();
  const [items, setItems] = useState(sessions);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const drop = (athleteId: string, date: string) => {
    const s = items.find((x) => x.id === drag);
    setOver(null);
    setDrag(null);
    if (!s || s.date === date) return;
    if (s.user_id !== athleteId) {
      setMsg("Une séance se déplace seulement sur la ligne de son athlète.");
      return;
    }
    const before = items;
    setItems(items.map((x) => (x.id === s.id ? { ...x, date } : x)));
    start(async () => {
      const r = await moveSession(s.id, date);
      if (r?.error) {
        setItems(before);
        setMsg(`Impossible de déplacer : ${r.error}`);
      } else {
        setMsg(null);
        router.refresh();
      }
    });
  };

  const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-2">
      {msg && <p className="rounded-lg bg-amber-500/10 p-2 text-sm text-amber-300">{msg}</p>}
      {pending && <p className="text-xs text-zinc-500">Enregistrement…</p>}
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-sm">
          <thead>
            <tr className="bg-white/5">
              <th className="w-40 px-3 py-2 text-left font-semibold text-zinc-300">Athlète</th>
              {days.map((d) => (
                <th key={d} className={`px-2 py-2 text-left font-semibold capitalize ${d === todayISO ? "text-arrow-400" : "text-zinc-300"}`}>{dayLabel(d)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {athletes.map((a) => (
              <tr key={a.id} className="border-t border-white/5 align-top">
                <td className="px-3 py-2">
                  <Link href={`/athletes/${a.id}`} className="font-semibold text-white hover:underline">{a.full_name ?? "Athlète"}</Link>
                </td>
                {days.map((d) => {
                  const key = `${a.id}|${d}`;
                  const list = items.filter((s) => s.user_id === a.id && s.date === d);
                  return (
                    <td
                      key={d}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setOver(key);
                      }}
                      onDragLeave={() => setOver((o) => (o === key ? null : o))}
                      onDrop={() => drop(a.id, d)}
                      className={`h-20 px-1.5 py-1.5 transition ${over === key ? "bg-arrow-600/20" : d === todayISO ? "bg-white/[0.03]" : ""}`}
                    >
                      <div className="space-y-1">
                        {list.map((s) => (
                          <Link
                            key={s.id}
                            href={`/seances/${s.id}`}
                            draggable
                            onDragStart={() => setDrag(s.id)}
                            onDragEnd={() => setDrag(null)}
                            className={`block cursor-grab truncate rounded-lg border px-2 py-1 text-xs active:cursor-grabbing ${STATUS[s.status] ?? STATUS.prevue} ${drag === s.id ? "opacity-50" : ""}`}
                            title={s.title}
                          >
                            {s.title}
                            {s.duration_min ? <span className="opacity-70"> · {s.duration_min}′</span> : null}
                          </Link>
                        ))}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-zinc-500">Glisse une séance vers un autre jour pour la déplacer (sur ordinateur). Clique dessus pour l&apos;ouvrir.</p>
    </div>
  );
}

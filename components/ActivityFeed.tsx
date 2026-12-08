import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Reactions } from "@/components/Reactions";
import { SharePR } from "@/components/SharePR";
import { timeAgo, type FeedItem } from "@/lib/feed";

const KIND_COLOR: Record<string, string> = { pr_test: "#f59e0b", pr_e1rm: "#ef4444", wod: "#f97316", seance: "#22c55e" };

export function ActivityFeed({ items, me, empty }: { items: FeedItem[]; me: string; empty?: React.ReactNode }) {
  if (!items.length) return <>{empty ?? <p className="text-sm text-zinc-400">Rien pour l&apos;instant.</p>}</>;
  return (
    <ul className="space-y-3">
      {items.map((a) => (
        <li key={a.id} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3" style={{ borderLeft: `3px solid ${KIND_COLOR[a.kind]}` }}>
          <Link href={a.user_id === me ? "/profil" : `/amis/${a.user_id}`} className="shrink-0"><Avatar url={a.avatar} name={a.name} size={42} /></Link>
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              {a.user_id === me ? (
                <span className="font-semibold text-white">{a.name}</span>
              ) : (
                <Link href={`/amis/${a.user_id}`} className="font-semibold text-white hover:underline">{a.name}</Link>
              )}{" "}
              <span className="text-xs text-zinc-500">· {timeAgo(a.created_at)}</span>
            </p>
            <p className="mt-0.5 font-semibold text-zinc-100">{a.icon} {a.title}</p>
            {a.detail && <p className="text-sm text-zinc-300">{a.detail}</p>}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${KIND_COLOR[a.kind]}26`, color: KIND_COLOR[a.kind] }}>{a.badge}</span>
              <div className="flex items-center gap-2">
                {a.user_id === me && <SharePR id={a.id} />}
                <Reactions activityId={a.id} counts={a.counts} mine={a.mine} own={a.user_id === me} />
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function FeedEmpty() {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-zinc-400">
      <p className="text-2xl">👥</p>
      <p className="mt-1">Ton fil est vide. Suis tes potes pour voir passer leurs records !</p>
      <Link href="/amis" className="btn-primary mt-3 inline-flex">Ajouter des amis</Link>
    </div>
  );
}

import { PushToggle } from "@/components/PushToggle";
import { requireUser } from "@/lib/auth";
import { clearRead, markAllRead } from "./actions";

const ICON: Record<string, string> = { rappel: "⏰", seance: "📅", retour: "💬", note: "📝", forme: "⚠️", message: "✉️", video: "🎥", rapport: "📊", objectif: "🎯", alerte: "🚨", ami: "👋", reaction: "🔥", defi: "🏁" };

export default async function NotificationsPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  const list = (data ?? []) as { id: string; kind: string; title: string; body: string | null; read_at: string | null; created_at: string }[];
  const unread = list.filter((n) => !n.read_at).length;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="h1">Notifications</h1>
        <div className="flex gap-2">
          {unread > 0 && (
            <form action={markAllRead}>
              <button className="btn-ghost">Tout marquer comme lu</button>
            </form>
          )}
          {list.length > unread && (
            <form action={clearRead}>
              <button className="btn-ghost">Effacer les lues</button>
            </form>
          )}
        </div>
      </div>
      <div className="card">
        <PushToggle />
      </div>
      {list.length === 0 ? (
        <p className="card text-sm text-zinc-500">Rien de neuf pour l&apos;instant.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((n) => (
            <li key={n.id}>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href={`/notifications/${n.id}`} className={`card flex gap-3 p-4 hover:border-arrow-500/60 ${n.read_at ? "opacity-60" : "border-violet-500/50"}`}>
                <span className="text-xl">{ICON[n.kind] ?? "🔔"}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2">
                    <span className="font-semibold">{n.title}</span>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {new Date(n.created_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}
                    </span>
                  </span>
                  {n.body && <span className="block truncate text-sm text-zinc-400">{n.body}</span>}
                </span>
                {!n.read_at && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-arrow-500" />}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

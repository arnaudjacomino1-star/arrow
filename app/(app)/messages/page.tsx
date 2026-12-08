import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { requireUser } from "@/lib/auth";
import { myContacts } from "@/lib/contacts";
import { myPeople } from "@/lib/people";
import { TemplateChips } from "@/components/TemplateChips";
import { sendGroupMessage } from "./actions";

export default async function MessagesPage({ searchParams }: { searchParams: { ok?: string; erreur?: string } }) {
  const { supabase, user, isStaff } = await requireUser();
  const { athletes, groups } = await myPeople(supabase, user.id, isStaff);
  const contacts = await myContacts(supabase, user.id);
  const { data } = await supabase
    .from("messages")
    .select("sender_id, recipient_id, body, created_at, read_at")
    .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
    .order("created_at", { ascending: false })
    .limit(500);
  const msgs = (data ?? []) as { sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null }[];
  const rows = contacts
    .map((c) => {
      const conv = msgs.filter((m) => m.sender_id === c.id || m.recipient_id === c.id);
      return { c, last: conv[0] ?? null, unread: conv.filter((m) => m.sender_id === c.id && !m.read_at).length };
    })
    .sort((a, b) => (b.last?.created_at ?? "").localeCompare(a.last?.created_at ?? ""));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="h1">Messages</h1>
      {searchParams.ok && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">✓ {searchParams.ok}</p>}
      {searchParams.erreur && <p className="rounded-lg border border-arrow-600/40 bg-arrow-600/10 p-3 text-sm text-arrow-400">{searchParams.erreur}</p>}
      {isStaff && athletes.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer font-semibold text-white">📣 Message à un groupe</summary>
          <form action={sendGroupMessage} className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-2">
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-sm has-[:checked]:border-arrow-500">
                <input type="checkbox" name="all" className="accent-arrow-500" /> Tous mes athlètes ({athletes.length})
              </label>
              {groups.map((g) => (
                <label key={g.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-sm has-[:checked]:border-arrow-500">
                  <input type="checkbox" name="group_id" value={g.id} className="accent-arrow-500" /> {g.name}
                </label>
              ))}
            </div>
            <TemplateChips target="group-body" staff />
            <textarea id="group-body" name="body" className="input min-h-[90px]" placeholder="Ton message… ({prenom} sera remplacé par le prénom de chacun)" required />
            <button className="btn-primary">Envoyer à tous</button>
            <p className="text-xs text-zinc-500">Chaque athlète reçoit le message dans sa conversation avec toi (et une notification).</p>
          </form>
        </details>
      )}
      {rows.length === 0 ? (
        <p className="card text-sm text-zinc-400">
          La messagerie relie un coach et ses athlètes. Rejoins un coach avec son code dans <Link href="/profil" className="text-arrow-400">Profil</Link>
          {" "}(ou ajoute des athlètes dans Athlètes si tu es coach).
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map(({ c, last, unread }) => (
            <li key={c.id}>
              <Link href={`/messages/${c.id}`} className={`card flex items-center gap-3 p-3 hover:border-arrow-500/60 ${unread ? "border-violet-500/60" : ""}`}>
                <Avatar url={c.avatar_url} name={c.full_name} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2">
                    <span className="font-semibold">{c.full_name}</span>
                    {last && <span className="shrink-0 text-xs text-zinc-500">{new Date(last.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>}
                  </span>
                  <span className="block truncate text-sm text-zinc-400">
                    {last ? `${last.sender_id === user.id ? "Toi : " : ""}${last.body}` : c.role === "athlete" ? "Athlète — écris-lui un premier message" : "Coach — écris-lui un premier message"}
                  </span>
                </span>
                {unread > 0 && <span className="rounded-full bg-arrow-600 px-2 py-0.5 text-xs font-bold">{unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

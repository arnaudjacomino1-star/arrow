import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Avatar } from "@/components/Avatar";
import { LiveForm } from "@/components/LiveForm";
import { requireUser } from "@/lib/auth";
import { myContacts } from "@/lib/contacts";
import { sendMessage } from "../actions";
import { TemplateChips } from "@/components/TemplateChips";

export default async function ConversationPage({ params }: { params: { id: string } }) {
  const { supabase, user, isStaff } = await requireUser();
  const contact = (await myContacts(supabase, user.id)).find((c) => c.id === params.id);
  if (!contact) notFound();
  const { data } = await supabase
    .from("messages")
    .select("*")
    .or(`and(sender_id.eq.${user.id},recipient_id.eq.${contact.id}),and(sender_id.eq.${contact.id},recipient_id.eq.${user.id})`)
    .order("created_at")
    .limit(300);
  const msgs = (data ?? []) as { id: string; sender_id: string; body: string; created_at: string; read_at: string | null }[];
  // Messages reçus = lus (et leurs notifications aussi)
  if (msgs.some((m) => m.sender_id === contact.id && !m.read_at)) {
    const now = new Date().toISOString();
    await supabase.from("messages").update({ read_at: now }).eq("sender_id", contact.id).eq("recipient_id", user.id).is("read_at", null);
    await supabase.from("notifications").update({ read_at: now }).eq("user_id", user.id).eq("kind", "message").eq("link", `/messages/${contact.id}`).is("read_at", null);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <AutoRefresh seconds={8} />
      <div className="flex items-center gap-3">
        <Link href="/messages" className="text-sm text-zinc-400 hover:text-white">←</Link>
        <Avatar url={contact.avatar_url} name={contact.full_name} size={40} />
        <div>
          <h1 className="font-display text-xl font-bold uppercase">{contact.full_name}</h1>
          <p className="text-xs text-zinc-500">{contact.role === "athlete" ? "Ton athlète" : "Ton coach"}</p>
        </div>
        {contact.role === "athlete" && (
          <Link href={`/athletes/${contact.id}`} className="ml-auto text-sm text-arrow-400 hover:underline">Voir sa fiche</Link>
        )}
      </div>
      <div className="card min-h-[50vh] space-y-2">
        {msgs.length === 0 && <p className="text-center text-sm text-zinc-500">Aucun message. Lance la conversation 👇</p>}
        {msgs.map((m) => {
          const mine = m.sender_id === user.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "rounded-br-sm bg-arrow-600 text-white" : "rounded-bl-sm bg-night-700"}`}>
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p className={`mt-0.5 text-right text-[10px] ${mine ? "text-white/70" : "text-zinc-500"}`}>
                  {new Date(m.created_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}
                  {mine && m.read_at ? " · lu" : ""}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="sticky bottom-3 space-y-2">
        <TemplateChips target="msg-body" staff={isStaff} />
        <LiveForm action={sendMessage} className="flex gap-2">
          <input type="hidden" name="to" value={contact.id} />
          <textarea id="msg-body" className="input min-h-[46px] flex-1" name="body" placeholder="Écrire un message…" required />
          <button className="btn-primary self-end">Envoyer</button>
        </LiveForm>
      </div>
    </div>
  );
}

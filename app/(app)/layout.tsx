import Link from "next/link";
import { Suspense } from "react";
import { Backdrop } from "@/components/Backdrop";
import { MobileNav } from "@/components/MobileNav";
import { OfflineSync } from "@/components/OfflineSync";
import { Avatar } from "@/components/Avatar";
import { Logo } from "@/components/Logo";
import { RestTimer } from "@/components/RestTimer";
import { TopNav } from "@/components/TopNav";
import { requireUser } from "@/lib/auth";

const ROLE_LABEL = { athlete: "Athlète", coach: "Coach", admin: "Admin" } as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, supabase, user } = await requireUser();
  const [{ count: notifCount }, { count: msgCount }] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("recipient_id", user.id).is("read_at", null),
  ]);
  const badge = (n: number | null) =>
    n ? <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-arrow-600 px-1 text-[10px] font-bold">{n > 9 ? "9+" : n}</span> : null;
  return (
    <div className="relative min-h-screen">
      <div className="print:hidden">
        <Suspense fallback={null}>
          <Backdrop />
        </Suspense>
      </div>
      <header className="sticky top-0 z-30 print:hidden border-b border-white/5 bg-night-950/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="absolute inset-x-0 bottom-0 h-px" style={{ background: "linear-gradient(90deg, transparent, rgb(var(--a) / 0.7), rgb(var(--b) / 0.7), transparent)" }} />
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex items-center justify-between py-3">
            <Link href="/tableau-de-bord">
              <Logo size={30} />
            </Link>
            <div className="flex items-center gap-1">
            <Link href="/messages" aria-label="Messages" className="relative rounded-full p-2 text-lg hover:bg-night-800">💬{badge(msgCount)}</Link>
            <Link href="/notifications" aria-label="Notifications" className="relative rounded-full p-2 text-lg hover:bg-night-800">🔔{badge(notifCount)}</Link>
            <Link href="/profil" className="flex items-center gap-3 rounded-full py-1 pl-3 pr-1 hover:bg-night-800">
              <span className="hidden text-right text-sm sm:block">
                <span className="block font-semibold leading-tight">{profile.full_name}</span>
                <span className="block text-xs text-arrow-400">{ROLE_LABEL[profile.role]}</span>
              </span>
              <Avatar url={profile.avatar_url} name={profile.full_name} size={36} />
            </Link>
            </div>
          </div>
          <div className="hidden md:block">
            <TopNav isAdmin={profile.role === "admin"} isStaff={profile.role !== "athlete"} />
          </div>
        </div>
      </header>
      {!profile.onboarded_at && (
        <div className="border-b border-arrow-600/40 bg-arrow-600/10 print:hidden">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
            <span>👋 Complète ton profil (photo, objectifs, santé) pour que ton coach adapte tes séances.</span>
            <Link href="/profil/questionnaire" className="btn-primary px-3 py-1.5 text-sm">Compléter (3 min)</Link>
          </div>
        </div>
      )}
      <main className="mx-auto max-w-7xl px-4 pb-40 pt-6 md:pb-32 md:pt-8 print:p-0">
        <p className="mb-4 hidden border-b border-zinc-300 pb-2 text-xs print:block">ARROW ATHLETICS · imprimé le {new Date().toLocaleDateString("fr-FR")}</p>
        {children}
      </main>
      <div className="print:hidden">
        <OfflineSync />
        <RestTimer />
        <MobileNav isAdmin={profile.role === "admin"} isStaff={profile.role !== "athlete"} />
      </div>
    </div>
  );
}

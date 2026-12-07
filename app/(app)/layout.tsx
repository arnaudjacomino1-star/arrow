import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Logo } from "@/components/Logo";
import { RestTimer } from "@/components/RestTimer";
import { TopNav } from "@/components/TopNav";
import { requireUser } from "@/lib/auth";

const ROLE_LABEL = { athlete: "Athlète", coach: "Coach", admin: "Admin" } as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-night-600/60 bg-night-950/85 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex items-center justify-between py-3">
            <Link href="/tableau-de-bord">
              <Logo size={30} />
            </Link>
            <Link href="/profil" className="flex items-center gap-3 rounded-full py-1 pl-3 pr-1 hover:bg-night-800">
              <span className="hidden text-right text-sm sm:block">
                <span className="block font-semibold leading-tight">{profile.full_name}</span>
                <span className="block text-xs text-arrow-400">{ROLE_LABEL[profile.role]}</span>
              </span>
              <Avatar url={profile.avatar_url} name={profile.full_name} size={36} />
            </Link>
          </div>
          <TopNav isAdmin={profile.role === "admin"} isStaff={profile.role !== "athlete"} />
        </div>
      </header>
      {!profile.onboarded_at && (
        <div className="border-b border-arrow-600/40 bg-arrow-600/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
            <span>👋 Complète ton profil (photo, objectifs, santé) pour que ton coach adapte tes séances.</span>
            <Link href="/profil/questionnaire" className="btn-primary px-3 py-1.5 text-sm">Compléter (3 min)</Link>
          </div>
        </div>
      )}
      <main className="mx-auto max-w-7xl px-4 pb-32 pt-8">{children}</main>
      <RestTimer />
    </div>
  );
}

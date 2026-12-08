"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { isActive, visibleNav } from "@/lib/nav";
import { themeFor } from "@/lib/theme";

// Barre d'onglets en bas de l'écran (téléphone) + menu « Plus » avec toutes les rubriques.
export function MobileNav({ isAdmin, isStaff }: { isAdmin: boolean; isStaff: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const all = visibleNav(isStaff, isAdmin);
  const main = [all[0], all.find((n) => n.href === (isStaff ? "/athletes" : "/seances"))!, isStaff ? all.find((n) => n.href === "/seances")! : all.find((n) => n.href === "/programmes")!, all.find((n) => n.href === "/forme")!];
  const moreActive = !main.some((m) => isActive(pathname, m.href));

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-night-600 bg-night-900/95 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-night-600" />
            <div className="grid grid-cols-4 gap-2">
              {[...all, { href: "/messages", label: "Messages", icon: "message" as const }, { href: "/videos", label: "Vidéos", icon: "video" as const }, { href: "/profil", label: "Profil", icon: "user" as const }].map((n) => {
                const t = themeFor(n.href);
                const active = isActive(pathname, n.href);
                return (
                  <Link key={n.href} href={n.href} className={`flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center text-[11px] font-semibold ${active ? "bg-white/10" : ""}`}>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${t.a}, ${t.b})` }}>
                      <Icon name={n.icon} size={20} />
                    </span>
                    {n.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-night-600/70 bg-night-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
        <div className="grid grid-cols-5">
          {main.map((n) => {
            const active = isActive(pathname, n.href);
            const c = themeFor(n.href).a;
            return (
              <Link key={n.href} href={n.href} className="flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold" style={{ color: active ? c : "#a1a1aa" }}>
                <span className={`rounded-full px-3 py-1 transition ${active ? "bg-white/10" : ""}`}>
                  <Icon name={n.icon} size={22} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {n.label}
              </Link>
            );
          })}
          <button type="button" onClick={() => setOpen((o) => !o)} className="flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold" style={{ color: moreActive || open ? "#fff" : "#a1a1aa" }}>
            <span className={`rounded-full px-3 py-1 ${moreActive || open ? "bg-white/10" : ""}`}>
              <Icon name="grid" size={22} />
            </span>
            Plus
          </button>
        </div>
      </nav>
    </>
  );
}

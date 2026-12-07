"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/tableau-de-bord", label: "Tableau de bord" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/seances", label: "Séances" },
  { href: "/programmes", label: "Programmes" },
  { href: "/records", label: "Records" },
  { href: "/forme", label: "Forme" },
  { href: "/sports", label: "Sports" },
  { href: "/nutrition", label: "Nutrition" },
  { href: "/corps", label: "Corps" },
  { href: "/sommeil", label: "Sommeil" },
  { href: "/sante", label: "Santé" },
];

export function TopNav({ isAdmin, isStaff }: { isAdmin: boolean; isStaff: boolean }) {
  const pathname = usePathname();
  const tabs = [
    ...TABS.slice(0, 1),
    ...(isStaff ? [{ href: "/athletes", label: "Athlètes" }] : []),
    ...TABS.slice(1),
    ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <nav className="no-scrollbar -mb-px flex gap-1 overflow-x-auto">
      {tabs.map((t) => {
        const active = pathname === t.href || pathname.startsWith(t.href + "/");
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`whitespace-nowrap border-b-2 px-4 py-3 font-display text-sm font-semibold uppercase tracking-wider transition ${
              active
                ? "border-arrow-500 text-white"
                : "border-transparent text-zinc-400 hover:border-violet-500/60 hover:text-zinc-100"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { isActive, visibleNav } from "@/lib/nav";
import { themeFor } from "@/lib/theme";

export function TopNav({ isAdmin, isStaff }: { isAdmin: boolean; isStaff: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="no-scrollbar -mb-px flex gap-0.5 overflow-x-auto">
      {visibleNav(isStaff, isAdmin).map((t) => {
        const active = isActive(pathname, t.href);
        const c = themeFor(t.href).a;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`group flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-3 font-display text-sm font-semibold uppercase tracking-wider transition ${
              active ? "text-white" : "border-transparent text-zinc-400 hover:text-zinc-100"
            }`}
            style={active ? { borderColor: c } : undefined}
          >
            <span className="transition group-hover:scale-110" style={{ color: active ? c : undefined }}>
              <Icon name={t.icon} size={16} />
            </span>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

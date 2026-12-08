import type { IconName } from "./theme";

export interface NavItem { href: string; label: string; icon: IconName; staff?: boolean; admin?: boolean }

export const NAV: NavItem[] = [
  { href: "/tableau-de-bord", label: "Accueil", icon: "home" },
  { href: "/athletes", label: "Athlètes", icon: "users", staff: true },
  { href: "/calendrier", label: "Planning", icon: "grid", staff: true },
  { href: "/catalogue", label: "Catalogue", icon: "book" },
  { href: "/seances", label: "Séances", icon: "calendar" },
  { href: "/programmes", label: "Programmes", icon: "layers" },
  { href: "/records", label: "Records", icon: "trophy" },
  { href: "/amis", label: "Amis", icon: "users" },
  { href: "/defis", label: "Défis", icon: "flame" },
  { href: "/objectifs", label: "Objectifs", icon: "flag" },
  { href: "/badges", label: "Badges", icon: "medal" },
  { href: "/rapport", label: "Rapport", icon: "activity" },
  { href: "/forme", label: "Forme", icon: "heart" },
  { href: "/sports", label: "Sports", icon: "medal" },
  { href: "/nutrition", label: "Nutrition", icon: "apple" },
  { href: "/corps", label: "Corps", icon: "scale" },
  { href: "/sommeil", label: "Sommeil", icon: "moon" },
  { href: "/sante", label: "Santé", icon: "activity" },
  { href: "/admin", label: "Admin", icon: "shield", admin: true },
];

export const visibleNav = (isStaff: boolean, isAdmin: boolean) => NAV.filter((n) => (!n.staff || isStaff) && (!n.admin || isAdmin));
export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

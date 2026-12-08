"use client";

import { useEffect, useState } from "react";

const THEMES = [
  { v: "dark", label: "🌙 Sombre" },
  { v: "light", label: "☀️ Clair" },
  { v: "auto", label: "🌗 Comme le téléphone" },
];
const SIZES = [
  { v: "md", label: "A", cls: "text-sm" },
  { v: "lg", label: "A", cls: "text-base" },
  { v: "xl", label: "A", cls: "text-lg" },
];

/** Applique les réglages sur la page (classes sur <html>). */
export function applyDisplay(theme: string, size: string) {
  const h = document.documentElement;
  const light = theme === "light" || (theme === "auto" && window.matchMedia("(prefers-color-scheme: light)").matches);
  h.classList.toggle("theme-light", light);
  h.classList.toggle("ui-text-lg", size === "lg");
  h.classList.toggle("ui-text-xl", size === "xl");
}

export function DisplaySettings() {
  const [theme, setTheme] = useState("dark");
  const [size, setSize] = useState("md");
  useEffect(() => {
    try {
      setTheme(localStorage.getItem("arrow-theme") ?? "dark");
      setSize(localStorage.getItem("arrow-size") ?? "md");
    } catch {
      /* ignore */
    }
  }, []);
  const save = (t: string, s: string) => {
    setTheme(t);
    setSize(s);
    try {
      localStorage.setItem("arrow-theme", t);
      localStorage.setItem("arrow-size", s);
    } catch {
      /* ignore */
    }
    applyDisplay(t, s);
  };
  const chip = (on: boolean) => `rounded-xl border px-3 py-2 text-sm ${on ? "border-arrow-500 bg-arrow-600/20 font-semibold" : "border-white/10 bg-white/5"}`;
  return (
    <div className="space-y-4">
      <div>
        <p className="label">Thème</p>
        <div className="flex flex-wrap gap-2">
          {THEMES.map((t) => (
            <button key={t.v} type="button" onClick={() => save(t.v, size)} className={chip(theme === t.v)}>{t.label}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="label">Taille du texte</p>
        <div className="flex items-end gap-2">
          {SIZES.map((s) => (
            <button key={s.v} type="button" onClick={() => save(theme, s.v)} className={`${chip(size === s.v)} w-12 font-bold ${s.cls}`} aria-label={`Taille ${s.v}`}>{s.label}</button>
          ))}
        </div>
      </div>
      <p className="text-xs text-zinc-500">Réglage enregistré sur cet appareil.</p>
    </div>
  );
}

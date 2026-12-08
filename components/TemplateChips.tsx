"use client";

import { MESSAGE_TEMPLATES } from "@/lib/message-templates";

/** Boutons qui remplissent la zone de texte avec un message tout prêt. */
export function TemplateChips({ target, staff }: { target: string; staff: boolean }) {
  const list = MESSAGE_TEMPLATES.filter((t) => (staff ? t.staff : !t.staff));
  return (
    <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
      {list.map((t) => (
        <button
          key={t.label}
          type="button"
          onClick={() => {
            const el = document.getElementById(target) as HTMLTextAreaElement | null;
            if (!el) return;
            el.value = t.text;
            el.focus();
          }}
          className="shrink-0 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300 hover:border-arrow-500 hover:text-white"
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

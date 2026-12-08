"use client";

/** Ouvre la fenêtre d'impression : choisir « Enregistrer en PDF » pour obtenir le fichier. */
export function PrintButton({ label = "🖨️ Imprimer / PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-ghost print:hidden">
      {label}
    </button>
  );
}

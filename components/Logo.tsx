/* eslint-disable @next/next/no-img-element */

/** Petit logo (icône « A » + nom) pour les barres de navigation. */
export function Logo({ size = 32, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img
        src="/logo-arrow-icon.png"
        alt="Arrow Athletics"
        width={size}
        height={size}
        className="rounded-lg ring-1 ring-arrow-600/40"
        style={{ width: size, height: size }}
      />
      {withText && (
        <span className="font-display text-xl font-extrabold uppercase leading-none tracking-[0.18em]">
          Arrow <span className="text-arrow-500">Athletics</span>
        </span>
      )}
    </span>
  );
}

/** Logo complet (emblème + ARROW + disciplines), pour l'accueil et la connexion. */
export function FullLogo({ className = "w-64" }: { className?: string }) {
  return <img src="/logo-arrow.png" alt="Arrow — Plus loin, en mieux" className={`${className} h-auto`} />;
}

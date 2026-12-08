"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { rgbOf, themeFor, type Motif } from "@/lib/theme";

// Décor de fond qui change selon la rubrique (et le sport dans le catalogue) :
// 2 halos de couleur qui bougent lentement + un motif dessiné en filigrane.
function MotifSvg({ motif }: { motif: Motif }) {
  const color = "currentColor";
  const s = { stroke: color, fill: "none", strokeWidth: 1.2 } as const;
  switch (motif) {
    case "dots":
      return (
        <svg className="h-full w-full">
          <defs><pattern id="m" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.4" fill={color} /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#m)" />
        </svg>
      );
    case "grid":
      return (
        <svg className="h-full w-full">
          <defs><pattern id="m" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M44 0H0v44" {...s} /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#m)" />
        </svg>
      );
    case "stripes":
      return (
        <svg className="h-full w-full">
          <defs><pattern id="m" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 0v28" {...s} strokeWidth={6} /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#m)" />
        </svg>
      );
    case "steps":
      return (
        <svg className="h-full w-full">
          <defs><pattern id="m" width="120" height="60" patternUnits="userSpaceOnUse"><path d="M0 60V45h30V30h30V15h30V0h30" {...s} /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#m)" />
        </svg>
      );
    case "rays":
      return (
        <svg className="h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice">
          {Array.from({ length: 24 }, (_, i) => {
            const a = (Math.PI * (i + 0.5)) / 24;
            return <line key={i} x1="500" y1="-60" x2={500 + Math.cos(a) * 1600} y2={-60 + Math.sin(a) * 1600} {...s} />;
          })}
        </svg>
      );
    case "pulse":
      return (
        <svg className="h-full w-full">
          <defs>
            <pattern id="m" width="360" height="140" patternUnits="userSpaceOnUse">
              <path d="M0 70h120l12-26 16 56 18-80 14 50h180" {...s} strokeWidth={1.6} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#m)" />
        </svg>
      );
    case "stars":
      return (
        <svg className="h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
          {Array.from({ length: 90 }, (_, i) => (
            <circle key={i} cx={(i * 137.5) % 1000} cy={(i * 293.7) % 1000} r={(i % 4) * 0.6 + 0.6} fill={color} />
          ))}
          <path d="M840 120a70 70 0 1 0 60 105 56 56 0 1 1-60-105z" fill={color} opacity={0.6} />
        </svg>
      );
    case "court":
      return (
        <svg className="h-full w-full" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
          <g {...s} strokeWidth={2.5} transform="rotate(-8 600 400)">
            <rect x="150" y="120" width="900" height="560" />
            <rect x="150" y="190" width="900" height="420" />
            <path d="M600 120v560M375 190v420M825 190v420M375 400h450" />
            <path d="M600 110v580" strokeWidth={5} strokeDasharray="2 10" />
          </g>
        </svg>
      );
    case "track":
      return (
        <svg className="h-full w-full" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
          <g {...s} strokeWidth={2}>
            {Array.from({ length: 6 }, (_, i) => {
              const r = 170 + i * 34;
              return <rect key={i} x={400 - r} y={400 - r} width={400 + 2 * r} height={2 * r} rx={r} />;
            })}
          </g>
        </svg>
      );
    case "plates":
      return (
        <svg className="h-full w-full" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
          <g {...s} strokeWidth={2}>
            <path d="M80 400h1040" strokeWidth={8} />
            {[200, 260, 940, 1000].map((x, i) => (
              <rect key={x} x={x - 22} y={400 - (i % 3 === 0 ? 220 : 170)} width="44" height={i % 3 === 0 ? 440 : 340} rx="10" />
            ))}
            <circle cx="600" cy="400" r="120" /><circle cx="600" cy="400" r="40" />
          </g>
        </svg>
      );
    case "waves":
      return (
        <svg className="h-full w-full">
          <defs><pattern id="m" width="200" height="60" patternUnits="userSpaceOnUse"><path d="M0 30q50-30 100 0t100 0" {...s} /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#m)" />
        </svg>
      );
    default:
      return (
        <svg className="h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="xMaxYMin slice">
          <g {...s}>{Array.from({ length: 9 }, (_, i) => <circle key={i} cx="950" cy="40" r={90 + i * 75} />)}</g>
        </svg>
      );
  }
}

/** Le décor seul (halos + motif), aux couleurs des variables --a / --b. */
export function DecorLayer({ motif }: { motif: Motif }) {
  return (
    <div aria-hidden data-backdrop className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-night-950">
      <div className="arrow-blob absolute -right-40 -top-48 h-[38rem] w-[38rem] rounded-full opacity-[0.28] blur-3xl" style={{ background: "rgb(var(--a))" }} />
      <div className="arrow-blob-2 absolute -bottom-56 -left-40 h-[34rem] w-[34rem] rounded-full opacity-[0.22] blur-3xl" style={{ background: "rgb(var(--b))" }} />
      <div className="absolute inset-0 opacity-[0.08] [mask-image:radial-gradient(ellipse_at_top_right,black_20%,transparent_75%)]" style={{ color: "rgb(var(--a))" }}>
        <MotifSvg motif={motif} />
      </div>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(11,6,20,0.85)_100%)]" />
    </div>
  );
}

export function Backdrop() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const t = themeFor(pathname, sp.get("sport"));
  return (
    <>
      <style>{`:root{--a:${rgbOf(t.a)};--b:${rgbOf(t.b)};}`}</style>
      <DecorLayer motif={t.motif} />
    </>
  );
}

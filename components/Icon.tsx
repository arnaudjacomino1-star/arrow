import type { IconName } from "@/lib/theme";

// Icônes au trait (style « lucide »), elles prennent la couleur du texte.
const P: Record<IconName, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  users: (<><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 12 0v1M16 4.2a4 4 0 0 1 0 7.6M22 21v-1a6 6 0 0 0-4-5.6" /></>),
  book: (<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>),
  calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18M8 14h2M14 14h2M8 18h2" /></>),
  layers: (<><path d="m12 2 10 5-10 5L2 7z" /><path d="m2 12 10 5 10-5M2 17l10 5 10-5" /></>),
  trophy: (<><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></>),
  heart: (<><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z" /><path d="M3.5 12h4l2-3 3 6 2-3h6" /></>),
  medal: (<><circle cx="12" cy="15" r="6" /><path d="M8.2 10.2 5 3h4l3 6 3-6h4l-3.2 7.2M12 12.5v5" /></>),
  apple: (<><path d="M12 7.5c-2-2-7-1.5-7 4 0 4 3 9.5 5.5 9.5 1 0 1.5-.5 1.5-.5s.5.5 1.5.5c2.5 0 5.5-5.5 5.5-9.5 0-5.5-5-6-7-4z" /><path d="M12 7.5c0-2 1-4.5 3.5-4.5" /></>),
  scale: (<><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M7.5 10a6 6 0 0 1 9 0M12 10l1.8-2.2" /></>),
  moon: (<><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /><path d="M17 3v2M16 4h2" /></>),
  activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  shield: (<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></>),
  message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  bell: (<><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></>),
  video: (<><path d="m22 8-6 4 6 4z" /><rect x="2" y="6" width="14" height="12" rx="2" /></>),
  user: (<><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></>),
  flag: <path d="M4 22V4a1 1 0 0 1 1-1h13l-2.5 5 2.5 5H5" />,
  grid: (<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>),
  racket: (<><ellipse cx="14.5" cy="8.5" rx="5.5" ry="6.5" transform="rotate(40 14.5 8.5)" /><path d="m10 13-6.5 6.5M11.5 6.5l5 5M13.5 4.5l5 5M9.5 9l4.5 4.5" /></>),
  run: (<><circle cx="15" cy="4.5" r="2" /><path d="m6.5 21 3.5-6.5 3 2.5v5M5 11.5l3.5-3.5 4 1 2.5 3.5 3.5 1" /></>),
  flame: <path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7.5-1-1-2-2.2-2-4-2 2-3 5-3 8.5 0 4 3 7 7 7z" />,
  dumbbell: <path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11" />,
};

export function Icon({ name, size = 20, className = "", strokeWidth = 1.8 }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {P[name]}
    </svg>
  );
}

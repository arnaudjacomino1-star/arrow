import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";

const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
});
const body = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "Arrow Athletics",
  description: "Entraînement, catalogue d'exercices, nutrition, sommeil et suivi des athlètes.",
  applicationName: "Arrow Athletics",
  appleWebApp: { capable: true, title: "Arrow", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0614",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        {/* Réglages d'affichage (thème, taille du texte) appliqués avant l'affichage pour éviter un flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("arrow-theme")||"dark",s=localStorage.getItem("arrow-size")||"md",h=document.documentElement;if(t==="light"||(t==="auto"&&matchMedia("(prefers-color-scheme: light)").matches))h.classList.add("theme-light");if(s==="lg")h.classList.add("ui-text-lg");if(s==="xl")h.classList.add("ui-text-xl")}catch(e){}`,
          }}
        />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}

import type { MetadataRoute } from "next";

// Permet d'installer Arrow sur l'écran d'accueil du téléphone (comme une vraie appli).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Arrow Athletics",
    short_name: "Arrow",
    description: "Entraînement, catalogue d'exercices, nutrition, sommeil et suivi des athlètes.",
    start_url: "/tableau-de-bord",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0614",
    theme_color: "#0b0614",
    lang: "fr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

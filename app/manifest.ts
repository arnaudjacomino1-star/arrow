import type { MetadataRoute } from "next";

// Permet d'installer Arrow sur l'écran d'accueil du téléphone (comme une vraie appli).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/tableau-de-bord",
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
    categories: ["sports", "health", "fitness"],
    shortcuts: [
      { name: "Mes séances", short_name: "Séances", url: "/seances", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Générer une séance", short_name: "Générer", url: "/seances/generer", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Forme du jour", short_name: "Forme", url: "/forme", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Records", short_name: "Records", url: "/records", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

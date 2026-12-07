/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }],
  },
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
    // Pas de cache côté navigateur pour les pages qui changent : la séance créée
    // apparaît tout de suite sans devoir changer d'onglet.
    staleTimes: { dynamic: 0, static: 30 },
  },
};

export default nextConfig;

import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
      <p className="font-display text-7xl font-extrabold text-arrow-500">404</p>
      <p className="text-zinc-300">Cette page n&apos;existe pas (ou plus).</p>
      <Link href="/tableau-de-bord" className="btn-primary">Retour au tableau de bord</Link>
    </main>
  );
}

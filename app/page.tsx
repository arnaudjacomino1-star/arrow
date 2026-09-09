import Link from 'next/link'

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight">ARROW</h1>
      <p className="text-gray-600 max-w-md">
        Plateforme multisport de coaching, préparation physique, programmation
        et suivi sportif.
      </p>
      <div className="flex gap-4">
        <Link
          href="/login"
          className="px-5 py-2 rounded-lg bg-black text-white hover:bg-gray-800 transition"
        >
          Se connecter
        </Link>
        <Link
          href="/signup"
          className="px-5 py-2 rounded-lg border border-black hover:bg-gray-100 transition"
        >
          Créer un compte
        </Link>
      </div>
    </main>
  )
}

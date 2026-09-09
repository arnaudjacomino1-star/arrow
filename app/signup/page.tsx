'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function SignupPage() {
  const router = useRouter()
  const supabase = createClient()

  const [prenom, setPrenom] = useState('')
  const [nom, setNom] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'coach' | 'sportif'>('sportif')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // Les infos passées ici (prenom, nom, role) sont récupérées par le
    // trigger SQL "handle_new_user" pour remplir automatiquement la table profiles.
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { prenom, nom, role },
      },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    setSuccess(true)
    setLoading(false)
  }

  if (success) {
    return (
      <main className="flex min-h-screen items-center justify-center p-8 text-center">
        <div className="max-w-sm space-y-3">
          <h1 className="text-2xl font-bold">Compte créé !</h1>
          <p className="text-gray-600">
            Vérifie ta boîte mail pour confirmer ton adresse, puis connecte-toi.
          </p>
          <Link href="/login" className="underline text-sm">
            Aller à la connexion
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 bg-white p-8 rounded-xl shadow-sm border"
      >
        <h1 className="text-2xl font-bold text-center">Créer un compte</h1>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">Prénom</label>
            <input
              required
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Nom</label>
            <input
              required
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg px-3 py-2"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Mot de passe</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg px-3 py-2"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Je suis</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'coach' | 'sportif')}
            className="w-full border rounded-lg px-3 py-2"
          >
            <option value="sportif">Sportif</option>
            <option value="coach">Coach</option>
          </select>
          <p className="text-xs text-gray-500 mt-1">
            Le rôle "admin" est attribué manuellement, pas via cette page.
          </p>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-black text-white rounded-lg py-2 hover:bg-gray-800 transition disabled:opacity-50"
        >
          {loading ? 'Création...' : 'Créer mon compte'}
        </button>

        <p className="text-sm text-center text-gray-600">
          Déjà un compte ?{' '}
          <Link href="/login" className="underline">
            Se connecter
          </Link>
        </p>
      </form>
    </main>
  )
}

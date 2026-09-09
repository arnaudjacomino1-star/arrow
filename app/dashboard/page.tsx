import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import LogoutButton from './logout-button'

export default async function DashboardPage() {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // On récupère le profil (rôle, prénom, nom) créé automatiquement
  // par le trigger SQL lors de l'inscription.
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, prenom, nom')
    .eq('id', user.id)
    .single()

  return (
    <main className="min-h-screen p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Dashboard ARROW</h1>
          <LogoutButton />
        </div>

        <div className="bg-white border rounded-xl p-6 space-y-2">
          <p>
            Bienvenue, <strong>{profile?.prenom ?? user.email}</strong> 👋
          </p>
          <p className="text-sm text-gray-600">
            Rôle : <span className="font-medium">{profile?.role ?? 'non défini'}</span>
          </p>
          <p className="text-sm text-gray-500 pt-4">
            C'est ici que viendront le calendrier, les sportifs, la
            bibliothèque, les séances, etc. — module par module.
          </p>
        </div>
      </div>
    </main>
  )
}

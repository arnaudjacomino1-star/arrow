import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'ARROW',
  description: 'Plateforme multisport de coaching, préparation physique et suivi sportif',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr">
      <body className="bg-gray-50 min-h-screen text-gray-900">{children}</body>
    </html>
  )
}

import { Outlet } from 'react-router-dom'
import { Navbar } from './Navbar.tsx'

/** Mise en page commune : barre de navigation + contenu de la page courante. */
export function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10">
        <Outlet />
      </main>
    </div>
  )
}

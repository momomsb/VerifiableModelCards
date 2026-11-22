import { Link, NavLink } from 'react-router-dom'
import { ConnectWallet } from './ConnectWallet.tsx'

const LINKS = [
  { to: '/', label: 'Accueil', end: true },
  { to: '/publish', label: 'Publier', end: false },
  { to: '/verify', label: 'Vérifier', end: false },
] as const

function linkClass({ isActive }: { isActive: boolean }): string {
  return `rounded-md px-3 py-1.5 text-sm font-medium transition ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`
}

export function Navbar() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link to="/" className="py-1 text-lg font-semibold text-slate-900">
            VerifiableModelCards
          </Link>
          <nav aria-label="Navigation principale" className="flex items-center gap-1">
            {LINKS.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass}>
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
        <ConnectWallet />
      </div>
    </header>
  )
}

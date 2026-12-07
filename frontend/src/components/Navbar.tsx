import { Link, NavLink } from 'react-router-dom'
import { text, useI18n } from '../lib/i18n.ts'
import { ConnectWallet } from './ConnectWallet.tsx'
import { LanguageSwitch } from './LanguageSwitch.tsx'

const LINKS = [
  { to: '/', label: text('Accueil', 'Home'), end: true },
  { to: '/publish', label: text('Publier', 'Publish'), end: false },
  { to: '/verify', label: text('Vérifier', 'Verify'), end: false },
  { to: '/models', label: text('Modèles', 'Models'), end: false },
] as const

function linkClass({ isActive }: { isActive: boolean }): string {
  return `border-b-3 py-1 font-semibold transition-colors ${
    isActive ? 'border-brand text-brand' : 'border-transparent text-muted hover:border-line hover:text-ink'
  }`
}

export function Navbar() {
  const { t } = useI18n()
  return (
    <header className="border-t-6 border-b border-t-brand border-b-line bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <img src="/favicon.svg" alt="" className="size-8" />
            VerifiableModelCards
          </Link>
          <nav aria-label={t('Navigation principale', 'Main navigation')} className="flex items-center gap-5">
            {LINKS.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass}>
                {t(label)}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <LanguageSwitch />
          <ConnectWallet />
        </div>
      </div>
    </header>
  )
}

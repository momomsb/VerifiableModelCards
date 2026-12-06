import type { ReactNode } from 'react'

const APP_NAME = 'VerifiableModelCards'

/** Titre de page (h1) et titre de l'onglet du navigateur. */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-8">
      <title>{`${title} · ${APP_NAME}`}</title>
      <h1 className="font-display text-3xl font-bold text-ink wrap-anywhere sm:text-4xl">{title}</h1>
      {children && <div className="mt-3 max-w-3xl text-lg text-muted">{children}</div>}
    </header>
  )
}

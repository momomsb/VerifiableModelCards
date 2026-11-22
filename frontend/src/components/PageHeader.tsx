import type { ReactNode } from 'react'

const APP_NAME = 'VerifiableModelCards'

/** Titre de page (h1) et titre de l'onglet du navigateur. */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-8">
      <title>{`${title} · ${APP_NAME}`}</title>
      <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
      {children && <div className="mt-2 text-slate-600">{children}</div>}
    </header>
  )
}

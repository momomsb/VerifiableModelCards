import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from './PageHeader.tsx'
import { primaryButton } from './styles.ts'

interface MessagePageProps {
  title: string
  /** Explication de la situation. */
  children: ReactNode
  /** Page proposée pour continuer. */
  to: string
  linkLabel: string
}

/** Page sans contenu (404, identifiant invalide ou absent du registre) : une explication et une issue. */
export function MessagePage({ title, children, to, linkLabel }: MessagePageProps) {
  return (
    <>
      <PageHeader title={title}>
        <p>{children}</p>
      </PageHeader>
      <Link to={to} className={primaryButton}>
        {linkLabel}
      </Link>
    </>
  )
}

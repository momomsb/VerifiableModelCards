import { CircleCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { panelClass, sectionTitle, smallSecondaryButton } from '../styles.ts'

/** Résultat d'une étape terminée, avec un bouton pour la refaire. */
export function StepSummary({
  title,
  editLabel,
  onEdit,
  disabled = false,
  children,
}: {
  title: string
  editLabel: string
  onEdit: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <section className={`space-y-5 p-6 ${panelClass}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <CircleCheck className="mt-0.5 size-6 shrink-0 text-brand" />
          <h3 className={`min-w-0 wrap-anywhere ${sectionTitle}`}>{title}</h3>
        </div>
        <button type="button" onClick={onEdit} disabled={disabled} className={smallSecondaryButton}>
          {editLabel}
        </button>
      </div>
      {children}
    </section>
  )
}

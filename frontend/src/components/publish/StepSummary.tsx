import type { ReactNode } from 'react'
import { secondaryButton } from '../styles.ts'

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
    <section className="space-y-4 rounded-lg border border-emerald-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <button type="button" onClick={onEdit} disabled={disabled} className={secondaryButton}>
          {editLabel}
        </button>
      </div>
      {children}
    </section>
  )
}

/** Ligne « libellé : valeur » d'une liste de détails. */
export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[12rem_1fr]">
      <dt className="text-sm font-medium text-slate-500">{label}</dt>
      <dd className="min-w-0 text-sm text-slate-900">{children}</dd>
    </div>
  )
}

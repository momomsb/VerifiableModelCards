import { useI18n } from '../lib/i18n.ts'

/** Barre de progression ; `value` entre 0 et 1. */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const { t } = useI18n()
  const percent = Math.round(Math.min(Math.max(value, 0), 1) * 100)
  return (
    <div className="space-y-2">
      <div className="flex justify-between gap-4">
        <span className="min-w-0 wrap-anywhere">{label}</span>
        {/* Masqué aux lecteurs d'écran : ils lisent déjà la valeur de la barre. */}
        <span aria-hidden="true" className="shrink-0 tabular-nums">
          {t(`${percent} %`, `${percent}%`)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-3 overflow-hidden rounded-box bg-brand-soft"
      >
        <div className="h-full bg-brand transition-[width]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../lib/i18n.ts'
import { smallSecondaryButton } from './styles.ts'

/** Hash complet en police à chasse fixe, avec un bouton pour le copier. */
export function HashDisplay({ value }: { value: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const Icon = copied ? Check : Copy

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Presse-papiers indisponible (contexte non sécurisé) : le hash reste sélectionnable.
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <code className="min-w-0 font-mono text-sm break-all text-ink">{value}</code>
      <button type="button" onClick={() => void copy()} className={smallSecondaryButton}>
        <Icon className="size-4" />
        {copied ? t('Copié', 'Copied') : t('Copier', 'Copy')}
      </button>
    </div>
  )
}

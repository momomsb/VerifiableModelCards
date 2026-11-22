import { useState } from 'react'

/** Hash complet en police à chasse fixe, avec un bouton pour le copier. */
export function HashDisplay({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)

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
    <div className="flex items-start gap-2">
      <code className="min-w-0 flex-1 break-all rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-800">
        {value}
      </code>
      <button
        type="button"
        onClick={() => void copy()}
        className="shrink-0 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
      >
        {copied ? 'Copié' : 'Copier'}
      </button>
    </div>
  )
}

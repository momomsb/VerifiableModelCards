import { Download } from 'lucide-react'
import { downloadText } from '../../lib/download.ts'
import type { CardDraft } from '../../services/index.ts'
import { HashDisplay } from '../HashDisplay.tsx'
import { primaryButton } from '../styles.ts'

/** Card générée : téléchargement du fichier exact, hash attendu et aperçu du JSON. */
export function CardDownload({ fileName, draft }: { fileName: string; draft: CardDraft<unknown> }) {
  return (
    <div className="space-y-4 rounded-box bg-brand-soft p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-lg font-semibold wrap-anywhere text-ink">{fileName}</p>
        <button type="button" onClick={() => downloadText(fileName, draft.json)} className={primaryButton}>
          <Download className="size-5" />
          Télécharger la card
        </button>
      </div>
      <p>
        Publiez ce fichier tel quel : la moindre modification (espace, fin de ligne, mise en forme) change son hash et
        sera refusée à l'étape 3.
      </p>
      <div>
        <p className="mb-1 text-muted">SHA-256 de la card (cardHash)</p>
        <HashDisplay value={draft.cardHash} />
      </div>
      <details>
        <summary className="font-semibold text-brand">Aperçu du JSON</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-box bg-white p-3 font-mono text-sm text-ink">{draft.json}</pre>
      </details>
    </div>
  )
}

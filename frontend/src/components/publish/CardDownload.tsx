import { downloadText } from '../../lib/download.ts'
import type { CardDraft } from '../../services/index.ts'
import { HashDisplay } from '../HashDisplay.tsx'
import { secondaryButton } from '../styles.ts'

/** Card générée : téléchargement du fichier exact, hash attendu et aperçu du JSON. */
export function CardDownload({ fileName, draft }: { fileName: string; draft: CardDraft<unknown> }) {
  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-sm text-slate-800">{fileName}</p>
        <button type="button" onClick={() => downloadText(fileName, draft.json)} className={secondaryButton}>
          Télécharger la card
        </button>
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-slate-500">SHA-256 de la card (cardHash)</p>
        <HashDisplay value={draft.cardHash} />
      </div>
      <details>
        <summary className="cursor-pointer text-sm text-slate-600">Aperçu du JSON</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded bg-white p-3 text-xs text-slate-800">{draft.json}</pre>
      </details>
      <p className="text-xs text-slate-500">
        Publiez ce fichier tel quel : la moindre modification (espace, fin de ligne, mise en forme) change son
        hash et sera refusée à l'étape 3.
      </p>
    </div>
  )
}

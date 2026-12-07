import { ArrowDown, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n.ts'
import type { DatasetRecord, ModelRecord } from '../services/index.ts'
import { ModelStatusBadge } from './Badge.tsx'
import { linkClass, panelClass, sectionTitle } from './styles.ts'

interface LineageProps {
  model: ModelRecord
  /** null si le dataset lié est introuvable. */
  dataset: DatasetRecord | null
  /** null si le modèle n'a pas de parent. */
  parent: ModelRecord | null
}

/**
 * D'où vient un modèle : son dataset et son modèle parent, reliés à lui.
 * Ce sont les deux seuls liens enregistrés par le contrat (datasetId et parentId). Le parent
 * n'est pas relié au dataset, car il a pu être entraîné sur un autre.
 */
export function Lineage({ model, dataset, parent }: LineageProps) {
  const { t } = useI18n()
  const no = t('n°\u00a0', '#')
  return (
    <section className="space-y-4">
      <h2 className={sectionTitle}>{t('Lignée', 'Lineage')}</h2>
      {/* Téléphone : de haut en bas. Écran plus large : de gauche à droite. */}
      <div className="flex flex-col sm:flex-row sm:items-stretch">
        <dl className="grid min-w-0 flex-1 gap-4 sm:auto-rows-fr">
          <Source label={t("Dataset d'entraînement", 'Training dataset')}>
            <Link to={`/datasets/${model.datasetId}`} className={linkClass}>
              {dataset ? `${dataset.name} (${no}${dataset.id})` : `Dataset ${no}${model.datasetId}`}
            </Link>
          </Source>
          {parent && (
            <Source label={t('Modèle parent', 'Parent model')}>
              <Link to={`/models/${parent.id}`} className={linkClass}>
                {parent.name} {parent.version} ({no}
                {parent.id.toString()})
              </Link>
              {parent.deprecated && <ModelStatusBadge deprecated />}
            </Source>
          )}
        </dl>

        <Connector branches={parent ? 2 : 1} />

        <div className="flex min-w-0 flex-1 flex-col justify-center rounded-box bg-brand p-5 text-white sm:self-center">
          <p>{t('Ce modèle', 'This model')}</p>
          <p className="text-xl font-semibold wrap-anywhere">
            {model.name} {model.version}
          </p>
          {!parent && <p className="mt-1">{t('Sans modèle parent', 'No parent model')}</p>}
        </div>
      </div>
    </section>
  )
}

/** Une origine du modèle : dataset ou modèle parent. */
function Source({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col justify-center p-5 ${panelClass}`}>
      <dt className="text-muted">{label}</dt>
      <dd className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg wrap-anywhere">{children}</dd>
    </div>
  )
}

/** Traits entre les origines et le modèle : une flèche simple, ou deux branches qui se rejoignent. */
function Connector({ branches }: { branches: 1 | 2 }) {
  // Coordonnées en % : le dessin s'étire à la hauteur des cadres voisins.
  const path = branches === 2 ? 'M0 25 H50 V75 H0 M50 50 H100' : 'M0 50 H100'
  return (
    <div aria-hidden="true" className="relative shrink-0 text-brand sm:w-20">
      <ArrowDown className="mx-auto my-2 size-8 sm:hidden" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 hidden size-full sm:block">
        <path d={path} fill="none" stroke="currentColor" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      <ChevronRight className="absolute top-1/2 -right-1 hidden size-7 -translate-y-1/2 sm:block" strokeWidth={3} />
    </div>
  )
}

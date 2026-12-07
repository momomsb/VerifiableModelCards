import type { ReactNode } from 'react'
import { useI18n } from '../lib/i18n.ts'
import { Alert } from './Alert.tsx'
import { PageHeader } from './PageHeader.tsx'
import { FactList } from './RecordDetails.tsx'
import { Seal } from './Seal.tsx'
import { panelClass } from './styles.ts'
import type { Warning } from './warnings.ts'

interface RecordHeaderProps {
  title: string
  subtitle: string
  /** Empreinte du fichier enregistré, dessinée dans le sceau. */
  hash: string
  warnings: Warning[]
  /** Informations principales : des <Fact>. */
  children: ReactNode
}

/** En-tête d'une fiche modèle ou dataset : nom, informations principales, sceau et avertissements. */
export function RecordHeader({ title, subtitle, hash, warnings, children }: RecordHeaderProps) {
  const { t } = useI18n()
  return (
    <div className="space-y-4">
      <div className={`flex items-center justify-between gap-8 border-t-6 border-t-brand p-6 sm:p-10 ${panelClass}`}>
        <div className="min-w-0">
          <PageHeader title={title}>
            <p>{subtitle}</p>
          </PageHeader>
          <FactList>{children}</FactList>
        </div>
        <Seal hash={hash} className="hidden size-44 text-brand md:block lg:size-52" />
      </div>
      {warnings.length > 0 && (
        <div role="alert" className="space-y-4">
          {warnings.map((warning) => (
            <Alert key={warning.title.fr} tone="warn" title={t(warning.title)}>
              {t(warning.text)}
            </Alert>
          ))}
        </div>
      )}
    </div>
  )
}

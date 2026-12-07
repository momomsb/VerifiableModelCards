import { Check, TriangleAlert, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useI18n } from '../lib/i18n.ts'
import { Seal } from './Seal.tsx'
import type { Warning } from './warnings.ts'

interface VerdictProps {
  verified: boolean
  fileHash: string
  /** Affichés dans un bandeau ambre, collé sous le verdict. */
  warnings?: Warning[]
  /** Phrase qui explique le verdict. */
  children: ReactNode
}

/** Verdict en très grand : vert « Vérifié » ou rouge « Non vérifié », plus les avertissements. */
export function Verdict({ verified, fileHash, warnings = [], children }: VerdictProps) {
  const { t } = useI18n()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const Icon = verified ? Check : X

  // La zone de dépôt vient de disparaître : on place le focus sur le verdict, pour que le
  // clavier et les lecteurs d'écran repartent de là.
  useEffect(() => titleRef.current?.focus(), [])

  return (
    <>
      <div
        className={`flex flex-col-reverse gap-6 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10 ${
          verified ? 'bg-ok' : 'bg-bad'
        }`}
      >
        <div className="min-w-0">
          <h2 ref={titleRef} tabIndex={-1} className="font-display text-5xl font-bold outline-none sm:text-6xl lg:text-8xl">
            {verified ? t('Vérifié', 'Verified') : t('Non vérifié', 'Not verified')}
            {warnings.length > 0 && <span className="sr-only">{t(', avec avertissement', ', with a warning')}</span>}
          </h2>
          <div className="mt-4 max-w-2xl text-lg sm:text-xl">{children}</div>
        </div>
        <Seal hash={fileHash} className="size-24 sm:size-44 lg:size-56">
          <Icon className="size-1/3" strokeWidth={3} />
        </Seal>
      </div>

      {warnings.length > 0 && (
        <div role="alert" className="space-y-6 bg-warn-strong p-6 text-ink sm:px-10">
          {warnings.map(({ title, text }) => (
            <div key={title.fr} className="flex gap-4">
              <TriangleAlert className="size-8 shrink-0 sm:size-10" />
              <div className="min-w-0 wrap-anywhere">
                <p className="font-display text-2xl font-bold sm:text-3xl">{t(title)}</p>
                <p className="mt-1 text-lg">{t(text)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

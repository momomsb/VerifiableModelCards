import { CircleCheck, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

const TONES = {
  ok: { Icon: CircleCheck, colors: 'border-ok bg-ok-soft text-ok' },
  warn: { Icon: TriangleAlert, colors: 'border-warn bg-warn-soft text-warn' },
}

/** Étiquette de statut : une icône et un mot. */
export function Badge({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  const { Icon, colors } = TONES[tone]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-box border px-2 py-0.5 text-sm font-semibold ${colors}`}>
      <Icon className="size-4 shrink-0" />
      {children}
    </span>
  )
}

/** Statut d'un modèle dans le registre. */
export function ModelStatusBadge({ deprecated }: { deprecated: boolean }) {
  return deprecated ? <Badge tone="warn">Déprécié</Badge> : <Badge tone="ok">Actif</Badge>
}

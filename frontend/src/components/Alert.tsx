import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

const TONES = {
  ok: { Icon: CircleCheck, colors: 'border-ok bg-ok-soft text-ok' },
  bad: { Icon: CircleX, colors: 'border-bad bg-bad-soft text-bad' },
  warn: { Icon: TriangleAlert, colors: 'border-warn bg-warn-soft text-warn' },
}

interface AlertProps {
  tone: keyof typeof TONES
  title?: string
  /** "alert" interrompt le lecteur d'écran, "status" attend une pause. */
  role?: 'alert' | 'status'
  children?: ReactNode
}

/** Message encadré : réussite, erreur ou avertissement, toujours avec une icône et un texte. */
export function Alert({ tone, title, role, children }: AlertProps) {
  const { Icon, colors } = TONES[tone]
  return (
    <div role={role} className={`flex gap-3 rounded-box border p-4 ${colors}`}>
      <Icon className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1 wrap-anywhere">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'text-ink' : undefined}>{children}</div>}
      </div>
    </div>
  )
}

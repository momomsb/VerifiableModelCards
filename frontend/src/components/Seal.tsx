import type { ReactNode } from 'react'

const TICKS = 64 // un SHA-256 s'écrit avec 64 caractères hexadécimaux
const INNER_RADIUS = 30

interface SealProps {
  /** Empreinte à dessiner ("0x" + 64 caractères). Absente : tous les traits ont la même longueur. */
  hash?: string
  /** Part des traits déjà tracés, de 0 à 1 (calcul de l'empreinte en cours). */
  progress?: number
  /** Taille et couleur, ex. "size-40 text-brand". */
  className: string
  /** Icône placée au centre. */
  children?: ReactNode
}

/**
 * Sceau dessiné à partir d'une empreinte : un trait par caractère, d'autant plus long que le
 * chiffre hexadécimal est grand (0 à f). Deux empreintes différentes donnent deux sceaux différents.
 * C'est une illustration : la vérification compare toujours l'empreinte complète.
 */
export function Seal({ hash, progress = 1, className, children }: SealProps) {
  const digits = hash?.slice(2) // sans le "0x"

  return (
    <div aria-hidden="true" className={`relative shrink-0 ${className}`}>
      <svg viewBox="0 0 100 100" className="size-full" stroke="currentColor" fill="none">
        <circle cx="50" cy="50" r="26.5" />
        {Array.from({ length: TICKS }, (_, index) => {
          const value = digits ? parseInt(digits[index], 16) : 4
          return (
            <line
              key={index}
              x1="50"
              x2="50"
              y1={50 - INNER_RADIUS}
              y2={50 - INNER_RADIUS - 3 - value}
              strokeWidth="1.7"
              opacity={index < progress * TICKS ? 1 : 0.2}
              transform={`rotate(${(index * 360) / TICKS} 50 50)`}
            />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}

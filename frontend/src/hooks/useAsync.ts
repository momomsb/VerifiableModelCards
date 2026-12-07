import { useCallback, useEffect, useState } from 'react'
import { errorText, type Localized } from '../lib/i18n.ts'

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'done'; data: T }
  | { status: 'error'; message: Localized }

/**
 * Exécute `load` au montage et à chaque changement de `key`, puis à chaque appel de `reload`.
 * Le résultat d'un chargement devenu obsolète (changement de page, rechargement) est ignoré.
 *
 * `load` peut changer à chaque rendu : seul `key` déclenche un nouveau chargement.
 */
export function useAsync<T>(load: () => Promise<T>, key: string): { state: AsyncState<T>; reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let current = true
    setState({ status: 'loading' })
    load().then(
      (data) => {
        if (current) setState({ status: 'done', data })
      },
      (error: unknown) => {
        if (current) setState({ status: 'error', message: errorText(error) })
      },
    )
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- volontaire : voir la documentation ci-dessus
  }, [key, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { state, reload }
}

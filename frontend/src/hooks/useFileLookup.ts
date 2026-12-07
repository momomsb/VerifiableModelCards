import { useEffect, useRef, useState } from 'react'
import { sha256File, type Bytes32Hex } from '../lib/hash.ts'
import { errorText, type Localized } from '../lib/i18n.ts'

export type FileLookupState<T> =
  | { status: 'idle' }
  | { status: 'hashing'; fileName: string; progress: number }
  | { status: 'lookup'; fileName: string }
  | { status: 'done'; fileName: string; hash: Bytes32Hex; result: T }
  | { status: 'error'; fileName: string; message: Localized }

export type FileLookupDone<T> = Extract<FileLookupState<T>, { status: 'done' }>

/**
 * Calcule le SHA-256 d'un fichier dans le navigateur (avec progression), puis appelle
 * `lookup(hash)` (ex. datasetIdByHash). Les résultats d'un calcul remplacé ou abandonné
 * (nouveau fichier, reset, démontage) sont ignorés.
 */
export function useFileLookup<T>(lookup: (hash: Bytes32Hex) => Promise<T>) {
  const [state, setState] = useState<FileLookupState<T>>({ status: 'idle' })
  const runRef = useRef(0)

  useEffect(
    () => () => {
      runRef.current++
    },
    [],
  )

  /** Résout avec l'état final, ou null si le calcul a échoué ou a été remplacé. */
  async function run(file: File): Promise<FileLookupDone<T> | null> {
    const id = ++runRef.current
    const isCurrent = () => id === runRef.current
    const fileName = file.name
    setState({ status: 'hashing', fileName, progress: 0 })
    try {
      const hash = await sha256File(file, {
        onProgress: (progress) => {
          if (isCurrent()) setState({ status: 'hashing', fileName, progress })
        },
      })
      if (!isCurrent()) return null
      setState({ status: 'lookup', fileName })
      const result = await lookup(hash)
      if (!isCurrent()) return null
      const done: FileLookupDone<T> = { status: 'done', fileName, hash, result }
      setState(done)
      return done
    } catch (error) {
      if (isCurrent()) setState({ status: 'error', fileName, message: errorText(error) })
      return null
    }
  }

  function reset() {
    runRef.current++
    setState({ status: 'idle' })
  }

  return { state, run, reset }
}

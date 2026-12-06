import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getApi,
  getRegistry,
  verifyFile,
  type VerificationResult,
  type VerificationStep,
} from '../services/index.ts'

export type VerificationState =
  | { status: 'idle' }
  | { status: 'running'; fileName: string; step: VerificationStep }
  | { status: 'done'; result: VerificationResult }
  | { status: 'error'; fileName: string; message: string }

const IDLE: VerificationState = { status: 'idle' }

/** Vérifie un fichier de poids ou de données (lecture seule, sans MetaMask) et expose l'avancement. */
export function useVerification() {
  const [state, setState] = useState<VerificationState>(IDLE)
  /** Numéro de la vérification en cours : les résultats d'une vérification annulée sont ignorés. */
  const runRef = useRef(0)

  useEffect(
    () => () => {
      runRef.current++
    },
    [],
  )

  const verify = useCallback(async (file: File) => {
    const run = ++runRef.current
    const isCurrent = () => run === runRef.current
    setState({ status: 'running', fileName: file.name, step: { step: 'hashing', progress: 0 } })
    try {
      const result = await verifyFile(file, {
        registry: getRegistry(),
        api: getApi(),
        onStep: (step) => {
          if (isCurrent()) setState({ status: 'running', fileName: file.name, step })
        },
      })
      if (isCurrent()) setState({ status: 'done', result })
    } catch (error) {
      if (!isCurrent()) return
      const message = error instanceof Error ? error.message : String(error)
      setState({ status: 'error', fileName: file.name, message })
    }
  }, [])

  const reset = useCallback(() => {
    runRef.current++
    setState(IDLE)
  }, [])

  return { state, verify, reset }
}

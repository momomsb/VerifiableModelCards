import { explorerAddressUrl, REGISTRY_ADDRESS } from '../lib/network.ts'
import { USE_MOCKS } from '../services/index.ts'
import { ExternalAnchor } from './RecordDetails.tsx'

const GITHUB_URL = 'https://github.com/momomsb/VerifiableModelCards'

/** Pied de page : copyright, licence, code source et registre utilisé (simulé ou contrat sur Sepolia). */
export function Footer() {
  return (
    <footer className="border-t border-line bg-white text-sm text-muted">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-6">
        <p>© 2026 VerifiableModelCards. Logiciel libre sous licence MIT.</p>
        <p>
          <ExternalAnchor href={GITHUB_URL}>Code source sur GitHub</ExternalAnchor>
        </p>
        {USE_MOCKS ? (
          <p>Mode démonstration : registre simulé, aucune donnée sur la blockchain.</p>
        ) : (
          REGISTRY_ADDRESS && (
            <p>
              <ExternalAnchor href={explorerAddressUrl(REGISTRY_ADDRESS)}>Contrat du registre sur Sepolia</ExternalAnchor>
            </p>
          )
        )}
      </div>
    </footer>
  )
}

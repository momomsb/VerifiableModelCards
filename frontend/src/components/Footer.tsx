import { useI18n } from '../lib/i18n.ts'
import { explorerAddressUrl, REGISTRY_ADDRESS } from '../lib/network.ts'
import { USE_MOCKS } from '../services/index.ts'
import { ExternalAnchor } from './RecordDetails.tsx'

const GITHUB_URL = 'https://github.com/momomsb/VerifiableModelCards'

/** Pied de page : copyright, licence, code source et registre utilisé (simulé ou contrat sur Sepolia). */
export function Footer() {
  const { t } = useI18n()
  return (
    <footer className="border-t border-line bg-white text-sm text-muted">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-6">
        <p>
          © 2026 VerifiableModelCards.{' '}
          {t('Logiciel libre sous licence MIT.', 'Free software under the MIT License.')}
        </p>
        <p>
          <ExternalAnchor href={GITHUB_URL}>{t('Code source sur GitHub', 'Source code on GitHub')}</ExternalAnchor>
        </p>
        {USE_MOCKS ? (
          <p>
            {t(
              'Mode démonstration : registre simulé, aucune donnée sur la blockchain.',
              'Demonstration mode: simulated registry, no data on the blockchain.',
            )}
          </p>
        ) : (
          REGISTRY_ADDRESS && (
            <p>
              <ExternalAnchor href={explorerAddressUrl(REGISTRY_ADDRESS)}>
                {t('Contrat du registre sur Sepolia', 'Registry contract on Sepolia')}
              </ExternalAnchor>
            </p>
          )
        )}
      </div>
    </footer>
  )
}

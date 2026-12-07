import { useId, useRef, useState, type FormEvent } from 'react'
import type { VerifiedUri } from '../../hooks/usePublishWizard.ts'
import { normalizeCardUri } from '../../lib/cardUri.ts'
import { errorText, useI18n, type Localized } from '../../lib/i18n.ts'
import {
  checkCardIntegrity,
  type ApiService,
  type CardDraft,
  type CardHost,
  type CardIntegrity,
  type TxKind,
} from '../../services/index.ts'
import { Alert } from '../Alert.tsx'
import { HashDisplay } from '../HashDisplay.tsx'
import { inputClass, panelClass, primaryButton, secondaryButton, sectionTitle } from '../styles.ts'

export interface CardToPublish {
  kind: TxKind
  label: string
  fileName: string
  draft: CardDraft<unknown>
}

interface PublicationStepProps {
  api: ApiService
  cards: CardToPublish[]
  published: Record<TxKind, VerifiedUri | null>
  onPublished: (kind: TxKind, value: VerifiedUri | null) => void
  /** Hébergement simulé (mode démo), null en production. */
  cardHost: CardHost | null
}

/** Étape 3 : l'utilisateur publie ses cards et colle leurs adresses ; la dApp vérifie leur hash. */
export function PublicationStep({ api, cards, published, onPublished, cardHost }: PublicationStepProps) {
  const { t } = useI18n()
  return (
    <div className="space-y-6">
      <section className="max-w-3xl">
        <h3 className={`mb-2 ${sectionTitle}`}>{t('Publiez vos cards', 'Publish your cards')}</h3>
        <p>
          {cards.length > 1
            ? t(
                "Déposez les fichiers téléchargés sans les modifier sur un hébergement public, puis collez l'adresse de chaque fichier brut :",
                'Upload the downloaded files, unmodified, to a public host, then paste the address of each raw file:',
              )
            : t(
                "Déposez le fichier téléchargé sans le modifier sur un hébergement public, puis collez l'adresse du fichier brut :",
                'Upload the downloaded file, unmodified, to a public host, then paste the address of the raw file:',
              )}
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 wrap-anywhere">
          <li>
            <strong>GitHub</strong>
            {t(
              <>
                {' '}
                : dépôt public, bouton « Raw » → <code>https://raw.githubusercontent.com/…</code> (un lien{' '}
                <code>github.com/…/blob/…</code> est converti automatiquement).
              </>,
              <>
                : public repository, “Raw” button → <code>https://raw.githubusercontent.com/…</code> (a{' '}
                <code>github.com/…/blob/…</code> link is converted automatically).
              </>,
            )}
          </li>
          <li>
            <strong>Hugging Face</strong>
            {t(
              <>
                {' '}
                : <code>https://huggingface.co/…/resolve/main/…</code> (les liens <code>/blob/</code> sont convertis).
              </>,
              <>
                : <code>https://huggingface.co/…/resolve/main/…</code> (<code>/blob/</code> links are converted).
              </>,
            )}
          </li>
          <li>
            <strong>IPFS</strong>
            {t(
              <>
                {' '}
                : <code>ipfs://&lt;CID&gt;/…</code>, lu via une passerelle publique.
              </>,
              <>
                : <code>ipfs://&lt;CID&gt;/…</code>, read through a public gateway.
              </>,
            )}
          </li>
        </ul>
        <p className="mt-3">
          {t(
            "La dApp télécharge chaque adresse et vérifie que son contenu a exactement le hash de la card générée avant d'autoriser l'enregistrement.",
            'The dApp downloads each address and checks that its content has exactly the hash of the generated card before allowing the registration.',
          )}
        </p>
      </section>

      {cards.map((card) => (
        <CardUriField
          key={card.kind}
          api={api}
          card={card}
          verified={published[card.kind]}
          onVerified={(value) => onPublished(card.kind, value)}
          cardHost={cardHost}
        />
      ))}
    </div>
  )
}

type CheckState =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'invalid'; message: Localized }
  | { state: 'done'; integrity: CardIntegrity; converted: boolean }

function CardUriField({
  api,
  card,
  verified,
  onVerified,
  cardHost,
}: {
  api: ApiService
  card: CardToPublish
  verified: VerifiedUri | null
  onVerified: (value: VerifiedUri | null) => void
  cardHost: CardHost | null
}) {
  const { t } = useI18n()
  const inputId = useId()
  const [input, setInput] = useState(verified?.uri ?? '')
  const [check, setCheck] = useState<CheckState>(
    verified ? { state: 'done', integrity: { status: 'valid' }, converted: false } : { state: 'idle' },
  )
  const runRef = useRef(0)
  const checking = check.state === 'checking'

  async function verify(raw: string) {
    const run = ++runRef.current
    const normalized = normalizeCardUri(raw)
    if (!normalized.valid) {
      setCheck({ state: 'invalid', message: normalized.message })
      onVerified(null)
      return
    }
    setInput(normalized.uri)
    setCheck({ state: 'checking' })
    const integrity = await checkCardIntegrity(api, normalized.uri, card.draft.cardHash)
    if (run !== runRef.current) return
    setCheck({ state: 'done', integrity, converted: normalized.converted })
    onVerified(integrity.status === 'valid' ? { uri: normalized.uri } : null)
  }

  async function simulate() {
    if (!cardHost) return
    const run = ++runRef.current
    setCheck({ state: 'checking' })
    try {
      const uri = await cardHost(card.draft.json)
      if (run === runRef.current) await verify(uri)
    } catch (error) {
      if (run === runRef.current) setCheck({ state: 'invalid', message: errorText(error) })
    }
  }

  function edit(value: string) {
    runRef.current++
    setInput(value)
    setCheck({ state: 'idle' })
    if (verified) onVerified(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void verify(input)
  }

  return (
    <section className={`space-y-4 p-6 ${panelClass}`}>
      <div>
        <h3 className={sectionTitle}>{card.label}</h3>
        <p className="mt-1 wrap-anywhere text-muted">{card.fileName}</p>
      </div>
      <form onSubmit={submit} className="space-y-2">
        <label htmlFor={inputId} className="block font-semibold text-ink">
          {t('Adresse de la card publiée', 'Address of the published card')} ({card.label.toLowerCase()})
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={inputId}
            value={input}
            onChange={(e) => edit(e.target.value)}
            disabled={checking}
            placeholder={t('https://raw.githubusercontent.com/… ou ipfs://…', 'https://raw.githubusercontent.com/… or ipfs://…')}
            spellCheck={false}
            aria-invalid={check.state === 'invalid' ? true : undefined}
            className={`font-mono ${inputClass}`}
          />
          <button type="submit" disabled={checking || input.trim() === ''} className={primaryButton}>
            {checking ? t('Vérification…', 'Checking…') : t('Vérifier', 'Check')}
          </button>
        </div>
      </form>
      {cardHost && (
        <button type="button" onClick={() => void simulate()} disabled={checking} className={secondaryButton}>
          {t('Simuler la publication (mode démo)', 'Simulate publication (demo mode)')}
        </button>
      )}
      <CheckResult check={check} expected={card.draft.cardHash} />
    </section>
  )
}

function CheckResult({ check, expected }: { check: CheckState; expected: string }) {
  const { t } = useI18n()
  switch (check.state) {
    case 'idle':
    case 'checking':
      return null
    case 'invalid':
      return (
        <Alert tone="bad" role="alert">
          {t(check.message)}
        </Alert>
      )
    case 'done': {
      const { integrity } = check
      if (integrity.status === 'valid') {
        return (
          <Alert
            tone="ok"
            role="status"
            title={t(
              'Card vérifiée : le fichier publié est identique à la card générée.',
              'Card verified: the published file is identical to the generated card.',
            )}
          >
            {check.converted && t('Adresse convertie en lien brut.', 'Address converted to a raw link.')}
          </Alert>
        )
      }
      if (integrity.status === 'mismatch') {
        return (
          <Alert
            tone="bad"
            role="alert"
            title={t(
              'Le fichier publié est différent de la card générée.',
              'The published file is different from the generated card.',
            )}
          >
            <p>
              {t(
                'Republiez le fichier téléchargé sans le modifier (même un espace ou une fin de ligne compte).',
                'Publish the downloaded file again without changing it (even a space or a line ending matters).',
              )}
            </p>
            <p className="mt-3 font-semibold">{t('Hash attendu', 'Expected hash')}</p>
            <HashDisplay value={expected} />
            <p className="mt-3 font-semibold">{t('Hash obtenu', 'Actual hash')}</p>
            <HashDisplay value={integrity.actualHash} />
          </Alert>
        )
      }
      return (
        <Alert
          tone="warn"
          role="alert"
          title={t(`Card inaccessible : ${integrity.message.fr}`, `Card not accessible: ${integrity.message.en}`)}
        >
          {t(
            'Vérifiez que le fichier est public et utilisez un lien brut (raw.githubusercontent.com, /resolve/ sur Hugging Face, passerelle IPFS) : les pages web classiques bloquent la lecture depuis le navigateur (CORS).',
            'Check that the file is public and use a raw link (raw.githubusercontent.com, /resolve/ on Hugging Face, IPFS gateway): ordinary web pages block reading from the browser (CORS).',
          )}
        </Alert>
      )
    }
  }
}

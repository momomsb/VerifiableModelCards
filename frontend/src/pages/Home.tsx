import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Seal } from '../components/Seal.tsx'
import { primaryButton, secondaryButton } from '../components/styles.ts'
import { text, useI18n } from '../lib/i18n.ts'

/** Vrais SHA-256 de deux textes qui diffèrent d'un seul octet : « iris-classifier 1.0.0 » et « …1.0.1 ». */
const ORIGINAL_HASH = '0x5ebe41ea61dc9367b4ae4658458e47e847340fceb6ac7ee33619776d680faa30'
const MODIFIED_HASH = '0x894e82533e6d1eb9f5d3da052567a180d296a4c09e95c55200da61d8373646cd'

const STEPS = [
  {
    title: text('Empreinte locale', 'Local fingerprint'),
    text: text(
      "Votre navigateur calcule l'empreinte SHA-256 du fichier. Le fichier ne quitte jamais votre ordinateur.",
      'Your browser computes the SHA-256 fingerprint of the file. The file never leaves your computer.',
    ),
  },
  {
    title: text('Enregistrement sur Sepolia', 'Registration on Sepolia'),
    text: text(
      "Le créateur signe avec MetaMask. L'empreinte, son adresse et la date sont inscrites sur la blockchain de test Ethereum.",
      "The creator signs with MetaMask. The fingerprint, the creator's address and the date are written to the Ethereum test blockchain.",
    ),
  },
  {
    title: text('Vérification par tous', 'Verification by anyone'),
    text: text(
      "Chacun dépose le fichier qu'il a reçu et compare son empreinte à celle du registre, sans portefeuille ni frais.",
      'Anyone can drop the file they received and compare its fingerprint with the registry, with no wallet and no fees.',
    ),
  },
]

const GUARANTEES = [
  {
    title: text('Intégrité', 'Integrity'),
    text: text("le fichier n'a pas changé, pas même d'un octet.", 'the file has not changed, not even by one byte.'),
  },
  {
    title: text("Authenticité de l'auteur", 'Author authenticity'),
    text: text(
      "l'adresse Ethereum qui a signé l'enregistrement est connue.",
      'the Ethereum address that signed the registration is known.',
    ),
  },
  {
    title: text('Antériorité', 'Proof of existence'),
    text: text(
      "le fichier existait déjà à la date d'enregistrement.",
      'the file already existed on the registration date.',
    ),
  },
  {
    title: text('Non-répudiation', 'Non-repudiation'),
    text: text(
      "cette adresse ne peut pas nier avoir signé l'enregistrement.",
      'this address cannot deny having signed the registration.',
    ),
  },
  {
    title: text('Lignée', 'Lineage'),
    text: text('chaque modèle est relié à son dataset.', 'each model is linked to its dataset.'),
  },
]

export function Home() {
  const { t } = useI18n()
  return (
    <div className="space-y-16 lg:space-y-20">
      <title>VerifiableModelCards</title>

      <section className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr] lg:py-6">
        <div>
          <h1 className="font-display text-4xl font-bold text-balance text-ink sm:text-5xl lg:text-6xl">
            {/* Le nom est déjà visible dans la barre de navigation. */}
            <span className="sr-only">{t('VerifiableModelCards : ', 'VerifiableModelCards: ')}</span>
            {t("Ce modèle d'IA est-il bien l'original\u00a0?", 'Is this AI model the original?')}
          </h1>
          <p className="mt-6 max-w-xl text-xl text-muted">
            {t(
              "Déposez un fichier : le registre public vous dit s'il est identique à celui qui a été publié, par qui et quand.",
              'Drop a file: the public registry tells you whether it is identical to the one that was published, by whom and when.',
            )}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/verify" className={primaryButton}>
              {t('Vérifier un fichier', 'Verify a file')}
            </Link>
            <Link to="/publish" className={secondaryButton}>
              {t('Publier un modèle', 'Publish a model')}
            </Link>
          </div>
        </div>

        <figure>
          <div className="grid grid-cols-2 gap-6 text-center">
            <SealExample hash={ORIGINAL_HASH}>{t('Fichier original', 'Original file')}</SealExample>
            <SealExample hash={MODIFIED_HASH}>{t('Un octet modifié', 'One byte changed')}</SealExample>
          </div>
          <figcaption className="mt-5 text-center text-muted">
            {t(
              "Chaque sceau est dessiné à partir de l'empreinte du fichier. Un seul octet change, tout le sceau change.",
              'Each seal is drawn from the fingerprint of the file. Change a single byte and the whole seal changes.',
            )}
          </figcaption>
        </figure>
      </section>

      <section>
        <HomeTitle>{t('Comment ça marche', 'How it works')}</HomeTitle>
        <ol className="mt-6 grid gap-8 md:grid-cols-3">
          {STEPS.map(({ title, text }, index) => (
            <li key={title.fr} className="border-t-4 border-brand pt-4">
              <h3 className="text-xl font-semibold text-ink">
                {index + 1}. {t(title)}
              </h3>
              <p className="mt-2 text-muted">{t(text)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <HomeTitle>{t('Ce que le registre garantit', 'What the registry guarantees')}</HomeTitle>
        <ul className="mt-5 grid gap-x-10 gap-y-4 md:grid-cols-2">
          {GUARANTEES.map(({ title, text }) => (
            <li key={title.fr} className="flex gap-3">
              <Check className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={3} />
              <span>
                <strong>{t(title)}</strong>
                {t(' : ', ': ')}
                {t(text)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function HomeTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">{children}</h2>
}

function SealExample({ hash, children }: { hash: string; children: ReactNode }) {
  return (
    <div>
      <Seal hash={hash} className="mx-auto aspect-square w-full max-w-56 text-brand" />
      <p className="mt-2 font-semibold text-ink">{children}</p>
    </div>
  )
}

import { Check, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Seal } from '../components/Seal.tsx'
import { primaryButton, secondaryButton } from '../components/styles.ts'

/** Vrais SHA-256 de deux textes qui diffèrent d'un seul octet : « iris-classifier 1.0.0 » et « …1.0.1 ». */
const ORIGINAL_HASH = '0x5ebe41ea61dc9367b4ae4658458e47e847340fceb6ac7ee33619776d680faa30'
const MODIFIED_HASH = '0x894e82533e6d1eb9f5d3da052567a180d296a4c09e95c55200da61d8373646cd'

const STEPS = [
  {
    title: 'Empreinte locale',
    text: "Votre navigateur calcule l'empreinte SHA-256 du fichier. Le fichier ne quitte jamais votre ordinateur.",
  },
  {
    title: 'Enregistrement sur Sepolia',
    text: "Le créateur signe avec MetaMask. L'empreinte, son adresse et la date sont inscrites sur la blockchain de test Ethereum.",
  },
  {
    title: 'Vérification par tous',
    text: "Chacun dépose le fichier qu'il a reçu et compare son empreinte à celle du registre, sans portefeuille ni frais.",
  },
]

const GUARANTEES = [
  { title: 'Intégrité', text: "le fichier n'a pas changé, pas même d'un octet." },
  { title: "Authenticité de l'auteur", text: "l'adresse Ethereum qui a signé l'enregistrement est connue." },
  { title: 'Antériorité', text: "le fichier existait déjà à la date d'enregistrement." },
  { title: 'Non-répudiation', text: "cette adresse ne peut pas nier avoir signé l'enregistrement." },
  { title: 'Lignée', text: 'chaque modèle est relié à son dataset.' },
]

export function Home() {
  return (
    <div className="space-y-16 lg:space-y-20">
      <title>VerifiableModelCards</title>

      <section className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr] lg:py-6">
        <div>
          <h1 className="font-display text-4xl font-bold text-balance text-ink sm:text-5xl lg:text-6xl">
            {/* Le nom est déjà visible dans la barre de navigation. */}
            <span className="sr-only">VerifiableModelCards : </span>
            Ce modèle d'IA est-il bien l'original&nbsp;?
          </h1>
          <p className="mt-6 max-w-xl text-xl text-muted">
            Déposez un fichier : le registre public vous dit s'il est identique à celui qui a été publié, par qui et
            quand.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/verify" className={primaryButton}>
              Vérifier un fichier
            </Link>
            <Link to="/publish" className={secondaryButton}>
              Publier un modèle
            </Link>
          </div>
        </div>

        <figure>
          <div className="grid grid-cols-2 gap-6 text-center">
            <SealExample hash={ORIGINAL_HASH}>Fichier original</SealExample>
            <SealExample hash={MODIFIED_HASH}>Un octet modifié</SealExample>
          </div>
          <figcaption className="mt-5 text-center text-muted">
            Chaque sceau est dessiné à partir de l'empreinte du fichier. Un seul octet change, tout le sceau change.
          </figcaption>
        </figure>
      </section>

      <section>
        <HomeTitle>Comment ça marche</HomeTitle>
        <ol className="mt-6 grid gap-8 md:grid-cols-3">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="border-t-4 border-brand pt-4">
              <h3 className="text-xl font-semibold text-ink">
                {index + 1}. {title}
              </h3>
              <p className="mt-2 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <HomeTitle>Ce que le registre garantit</HomeTitle>
          <ul className="mt-5 space-y-3">
            {GUARANTEES.map(({ title, text }) => (
              <li key={title} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={3} />
                <span>
                  <strong>{title}</strong> : {text}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <HomeTitle>Ce qu'il ne garantit pas</HomeTitle>
          <p className="mt-5 flex gap-3">
            <X className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={3} />
            <span>
              <strong>La véracité d'une card</strong> : le registre prouve qu'une description n'a pas changé, pas que ce
              qu'elle affirme est vrai.
            </span>
          </p>
        </div>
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

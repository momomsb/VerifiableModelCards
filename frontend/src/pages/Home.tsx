import { Link } from 'react-router-dom'

export function Home() {
  return (
    <section className="mx-auto max-w-3xl py-8 text-center">
      <title>VerifiableModelCards</title>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">VerifiableModelCards</h1>
      <div className="mt-6 space-y-3 text-lg leading-relaxed text-slate-600">
        <p>
          VerifiableModelCards enregistre sur la blockchain Ethereum (Sepolia) l'empreinte SHA-256 des
          modèles d'IA, de leurs model cards et de leurs datasets.
        </p>
        <p>
          Vos fichiers ne quittent jamais votre ordinateur : seule leur empreinte, calculée dans votre
          navigateur, est publiée, avec l'adresse de son auteur et la date.
        </p>
        <p>
          Chacun peut ensuite vérifier, sans portefeuille, qu'un modèle est bien celui qui a été publié et
          qu'il n'a pas été modifié.
        </p>
      </div>
      <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
        <Link
          to="/publish"
          className="rounded-md bg-indigo-600 px-5 py-2.5 font-medium text-white shadow-sm hover:bg-indigo-700"
        >
          Publier un modèle
        </Link>
        <Link
          to="/verify"
          className="rounded-md border border-slate-300 bg-white px-5 py-2.5 font-medium text-slate-800 shadow-sm hover:bg-slate-50"
        >
          Vérifier un fichier
        </Link>
      </div>
    </section>
  )
}

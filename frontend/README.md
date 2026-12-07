# VerifiableModelCards — Frontend

dApp React du registre VerifiableModelCards : elle ancre sur Ethereum Sepolia les hashes
SHA-256 des modèles d'IA, de leurs model cards et de leurs datasets. Les fichiers ne quittent
jamais le navigateur ; seul leur hash est envoyé.

Stack : Vite, React, TypeScript, ethers v6, react-router-dom, Tailwind CSS, Vitest.

## Prérequis

- Node.js 22.13 (ou version 22 plus récente), ou 24 et plus
- MetaMask (uniquement pour publier ; la vérification fonctionne sans)

## Installation

```bash
npm install
cp .env.example .env   # puis renseigner les variables VITE_*
```

## Modes : démo (mock) ou réel

| `VITE_USE_MOCKS` | Contrat | Backend |
| ---------------- | ------- | ------- |
| `true`  | simulé en mémoire, avec des données de démo (`services/mockRegistry.ts`, `mockSeed.ts`) | simulé (`services/mockApi.ts`) |
| `false` | vrai contrat sur Sepolia (`services/ethersRegistry.ts`) | FastAPI sur `VITE_API_URL` (`services/httpApi.ts`) |

En mode réel :
- lancer le backend (`cd backend && uvicorn app.main:app --reload`) ;
- les lectures passent par `VITE_RPC_URL` (sans MetaMask) ; les écritures sont signées par
  MetaMask sur Sepolia ;
- `VITE_REGISTRY_ADDRESS` et `VITE_REGISTRY_DEPLOY_BLOCK` viennent de `contracts/deployments.md`.

Le mock reproduit les règles et les raisons de revert du vrai contrat, et les mêmes cards que
le backend : les tests restent représentatifs.

## Langues

Le bouton de la barre de navigation passe l'interface du français (par défaut) à l'anglais ; le choix
est retenu dans le navigateur. Les deux versions d'un texte sont écrites côte à côte dans le code :
`t('Vérifier', 'Verify')`, voir `src/lib/i18n.ts`. Les cards et les données du registre ne sont jamais
traduites. Les messages du backend sont traduits dans `src/services/backendText.ts`, à compléter si un
message change dans `backend/app/validation.py` ou `backend/app/main.py`.

## Scripts

| Commande          | Rôle                                  |
| ----------------- | ------------------------------------- |
| `npm run dev`     | Serveur de développement              |
| `npm run build`   | Vérification TypeScript + build       |
| `npm run preview` | Prévisualiser le build                |
| `npm run lint`    | Lint (oxlint)                         |
| `npm test`        | Tests unitaires (Vitest)              |

## Arborescence

```
src/
  components/   composants réutilisables
  contracts/    ABI ModelRegistry.json (exportée depuis Remix)
  hooks/        hooks React (useWallet, ...)
  lib/          utilitaires purs (hash SHA-256, ...)
  pages/        Home, Publish, Verify, Models, ModelDetail, DatasetDetail
  services/     accès au contrat (registry) et au backend (api), mocks
  test/         configuration Vitest
```

Test de lecture du vrai contrat sur Sepolia (désactivé par défaut, réseau requis) :

```powershell
$env:VMC_SEPOLIA="1"; npx vitest run src/services/ethersRegistry.test.ts
```

## Dépannage

Sous Windows, si `npm test` échoue avec `Cannot read properties of undefined (reading 'config')`,
le terminal est probablement ouvert sur `c:\...` (lecteur en minuscule) : vitest est alors chargé
deux fois. Relancer depuis `C:\...` (`cd C:\chemin\vers\frontend`).

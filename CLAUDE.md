# VerifiableModelCards — Monorepo

## Le projet en bref
Projet du module Technologie Blockchain (ENSA El Jadida, 2026/2027).
VerifiableModelCards est un registre décentralisé qui ancre sur Ethereum (testnet Sepolia) les
empreintes SHA-256 des modèles d'IA, de leurs model cards et de leurs datasets. N'importe qui peut
ensuite vérifier qu'un modèle téléchargé est authentique, inchangé et daté.

Principe fondamental : les fichiers restent HORS chaîne (GitHub, Hugging Face, IPFS).
Seules leurs empreintes (bytes32), les URI des cards, le créateur (msg.sender) et la date
(block.timestamp) sont stockés dans le smart contract.

Ce que le système garantit : intégrité, authenticité de l'auteur, antériorité, non-répudiation,
lignée modèle → dataset. Ce qu'il ne garantit PAS : la véracité du contenu d'une card.

## Périmètre de la version actuelle
- Acteurs : Créateur (écrit, avec MetaMask), Utilisateur (vérifie, sans wallet ni gas),
  Auditeur (atteste un modèle, rôle `AUDITOR_ROLE`), Administrateur (le déployeur, attribue
  `AUDITOR_ROLE`).
- Décision du 2026-11-26 : le contrat garde AccessControl (OpenZeppelin) et les attestations.
  Le frontend et le backend les affichent en lecture ; l'écriture (`attest`) est réservée aux
  auditeurs.
- Pas de mainnet, pas de token, pas d'hébergement des fichiers par notre système.
- Depuis le 2026-11-26, le projet est finalisé par une seule personne : une tâche peut toucher
  plusieurs dossiers, mais tout changement d'interface doit être signalé et reporté ici.



## Règles de travail pour Claude Code
1. Travaille UNIQUEMENT dans le dossier de la tâche demandée (contracts/, backend/ ou frontend/).
   Ne modifie jamais un autre dossier sans demande explicite.
2. Les fichiers partagés (README.md racine, .gitignore, contracts/abi/) ne se modifient que si
   la tâche le demande.
3. L'ABI de référence est contracts/abi/ModelRegistry.json. Le frontend et le backend en gardent
   une copie ; ne jamais modifier ces copies à la main, toujours recopier la référence.
4. Si une tâche demande de changer l'interface du contrat ou de l'API, signale-le clairement :
   cela impacte les autres équipes et ce fichier doit être mis à jour.
5. Aucune clé privée, aucun secret dans le code ni dans Git. Configuration par fichiers .env
   (non versionnés) et .env.example (versionnés, sans valeurs secrètes).

## Contrat d'interface commun (à respecter par les 3 parties)

### Format des hashes
- Algorithme : SHA-256 sur les OCTETS EXACTS du fichier (jamais sur un JSON reformaté).
- Représentation : "0x" + 64 caractères hexadécimaux minuscules = bytes32 en Solidity.
- Le même fichier doit donner le même hash dans le navigateur (Web Crypto / hash-wasm),
  dans le backend et dans la CLI (hashlib). Tout changement de format est interdit sans accord.

### Smart contract ModelRegistry (Solidity ^0.8.20, réseau Sepolia, chainId 11155111)
Les identifiants commencent à 1 ; 0 signifie « absent ». Référence complète :
contracts/API_REFERENCE.md ; adresse : contracts/deployments.md.

Écriture :
- `registerDataset(bytes32 dataHash, bytes32 cardHash, string cardURI, string name) → uint256 id`
- `registerModel(bytes32 weightsHash, bytes32 cardHash, string cardURI, string name,
  string version, uint256 datasetId, uint256 parentId) → uint256 id`
  (datasetId obligatoire et existant ; parentId = 0 ou modèle existant)
- `deprecate(uint256 modelId, string reason)` : créateur du modèle uniquement, une seule fois
- `attest(uint256 modelId, bytes32 reportHash, string reportURI)` : `AUDITOR_ROLE` uniquement

Lecture (view, sans wallet) :
- `verifyModel(bytes32 weightsHash) → uint256` (0 si inconnu) ; `datasetIdByHash(bytes32) → uint256`
- `getModel(id) → Model`, `getDataset(id) → Dataset`, `getAttestations(id) → Attestation[]`
  (revert « unknown model / unknown dataset » si l'ID n'existe pas)
- `modelCount()`, `datasetCount()`
- Le motif de dépréciation n'est pas stocké : il se lit dans l'événement `ModelDeprecated`.

Événements : `DatasetRegistered(id, dataHash, creator)`,
`ModelRegistered(id, weightsHash, datasetId, creator)`, `ModelAttested(modelId, auditor, reportHash)`,
`ModelDeprecated(modelId, reason)`.

Messages de revert : "null hash", "dataset already registered", "model already registered",
"unknown dataset", "unknown parent", "missing metadata", "unknown model", "not creator",
"already deprecated", "missing report" (+ erreur `AccessControlUnauthorizedAccount`).

### Cards (référence : backend/schemas/*.schema.json)
Le schéma JSON du backend fait référence ; le frontend s'y adapte. Les hashes dans les cards
suivent le format commun ("0x" + 64 hex minuscules). `training_data.dataset_id` est optionnel.

### API du backend (détails : backend/README.md)
- `POST /cards/{dataset|model}/generate` : champs du schéma (sans schema_version) →
  `{card, json, sha256}` ; `json` = texte exact à publier, `sha256` = cardHash.
- `POST /cards/{dataset|model}/validate` (multipart) ; `GET /verify/{hash}` ;
  `GET /models/{id}` ; `GET /datasets/{id}` ; `GET /models?search=` ; `GET /datasets?search=` ;
  `GET /history` ; `POST /index/sync`.
- Réponses en snake_case (`model_id`, `weights_sha256`…). Erreurs : 400 hash mal formé,
  404 ID inconnu, 502 blockchain injoignable (`{detail}`), 422 `{detail, issues: [{field, message}]}`.


## Flux principaux
- Enregistrement : hash calculé localement (dApp ou CLI) → card générée et validée par le
  backend → le créateur publie fichiers et cards et récupère les URI → la dApp vérifie que
  chaque URI renvoie bien la card générée → registerDataset puis registerModel signés dans
  MetaMask → ID récupéré dans l'événement du reçu.
- Vérification : hash local du fichier → verifyModel(hash) et datasetIdByHash(hash) → si trouvé,
  getModel ou getDataset, téléchargement de la card via cardURI et comparaison avec cardHash →
  affichage Vérifié / Non vérifié. Le même écran (/verify) et la même commande (`vmc verify`)
  acceptent un fichier de poids ou un fichier de données : le type est reconnu par le registre.
  Doit fonctionner sans MetaMask et même si le backend est indisponible (lecture directe du
  contrat par la dApp ou la CLI).

## Stack par dossier
- contracts/ : Solidity, Remix IDE (compilation, tests Solidity Unit Testing, déploiement),
  MetaMask, Sepolia.
- backend/ : Python 3.11+, FastAPI, Pydantic, web3.py, hashlib, jsonschema, pytest.
  CLI `vmc` : `vmc register model.pkl --card model_card.json --dataset data.csv`,
  `vmc verify model.pkl`. La CLI s'exécute sur la machine de l'utilisateur.
- frontend/ : Vite, React, TypeScript, ethers v6, react-router-dom, Tailwind CSS, Vitest.

## Variables d'environnement (noms communs)
- REGISTRY_ADDRESS / VITE_REGISTRY_ADDRESS : adresse de ModelRegistry sur Sepolia
- RPC_URL / VITE_RPC_URL : URL RPC Sepolia (lecture seule)
- VITE_API_URL : URL du backend
- VITE_EXPLORER_URL : https://sepolia.etherscan.io
- INDEX_FROM_BLOCK / VITE_REGISTRY_DEPLOY_BLOCK : bloc de déploiement du contrat (recherche d'événements)
- VITE_USE_MOCKS : true = contrat et backend simulés (démo hors ligne), false = vrais services

## Commandes
- Frontend : `cd frontend && npm install && npm run dev` ; tests `npm test` ; `npm run build`
- Backend : `cd backend && python -m venv .venv && pip install -r requirements.txt` ;
  serveur `uvicorn app.main:app --reload` ; tests `pytest`
- Contrat : ouvrir contracts/ModelRegistry.sol dans Remix ; après chaque déploiement, exporter
  l'ABI vers contracts/abi/ et mettre à jour contracts/deployments.md

## Git
- Une branche par partie : frontend, backend, contracts ; Pull Request vers main.
- Committer seulement son dossier : `git add frontend/` (pas `git add .`).
- Messages : `feat(frontend): ...`, `fix(backend): ...`, `chore(contracts): ...`.
- Récupérer régulièrement main (`git fetch origin && git merge origin/main`) pour éviter
  une divergence longue.
- Ne jamais committer : .env, node_modules/, dist/, .venv/, __pycache__/.

## Démo attendue (critères de validation)
1. Publier un dataset puis un modèle (Iris) : IDs et liens Etherscan affichés.
2. Vérifier le .pkl : Vérifié.
3. Modifier un octet du .pkl : Non vérifié.
4. Modifier la card publiée : intégrité de la card signalée comme altérée.
5. Réenregistrer le même hash : transaction refusée.
6. Déprécier le modèle (créateur uniquement) : avertissement visible à la vérification.
7. La vérification fonctionne sans wallet et aucun fichier n'est envoyé à un serveur.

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
- Acteurs : Créateur (écrit, avec MetaMask) et Utilisateur (vérifie, sans wallet ni gas).
- HORS PÉRIMÈTRE pour l'instant : rôles Administrateur et Auditeur, attestations, AccessControl.
  Ne pas les implémenter tant que l'équipe ne l'a pas décidé. Le frontend peut prévoir un
  emplacement vide « Attestations (bientôt) ».
- Pas de mainnet, pas de token, pas d'hébergement des fichiers par notre système.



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
Les identifiants commencent à 1 ; 0 signifie « absent ».


## Flux principaux
- Enregistrement : hash calculé localement (dApp ou CLI) → card générée et validée par le
  backend → le créateur publie fichiers et cards et récupère les URI → la dApp vérifie que
  chaque URI renvoie bien la card générée → registerDataset puis registerModel signés dans
  MetaMask → ID récupéré dans l'événement du reçu.
- Vérification : hash local du fichier → verifyModel(hash) → si trouvé, getModel, téléchargement
  de la card via cardURI et comparaison avec cardHash → affichage Vérifié / Non vérifié.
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

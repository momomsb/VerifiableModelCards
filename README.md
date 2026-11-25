# VerifiableModelCards — Backend Python

Backend du projet **VerifiableModelCards** (module Technologie Blockchain,
ENSA El Jadida, 2026/2027). Couvre les parties "Backend Python" et "schémas
JSON des cards" du cahier des charges. Le smart contract (Remix/Sepolia) et
la dApp React sont réalisés par le reste de l'équipe.

## Ce que fait ce backend

| Besoin | Où |
|---|---|
| BF3 — calculer les hashes localement | `app/hashing.py`, CLI `vmc hash` |
| Valider une card contre son schéma JSON (§5.2) | `app/validation.py`, `schemas/*.schema.json` |
| BF4/BF5 — vérifier un fichier/une card via le registre on-chain | `app/blockchain.py` (`full_verify_model`), route `GET /verify/{hash}`, CLI `vmc verify` |
| BF6 — consulter la fiche complète d'un modèle | `GET /models/{id}`, CLI `vmc show` |
| BF7 — lire les attestations | `get_attestations`, inclus dans `/models/{id}` et `/verify/{hash}` |
| BF9 — rechercher un modèle par nom | `app/indexer.py`, `GET /search/models` |
| BF12 — historique des enregistrements | `GET /history` |

**Le backend ne détient aucune clé privée et n'écrit jamais sur la
blockchain.** Toutes les écritures (`registerDataset`, `registerModel`,
`attest`, `deprecate`) sont signées côté client par MetaMask dans la dApp.
Le backend ne fait que : (1) valider des cards JSON, (2) lire des fonctions
`view` du contrat, (3) indexer les événements pour la recherche.

## Installation

```bash
cd vmc-backend
python3 -m venv .venv 
 .venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # puis renseigner RPC_URL et CONTRACT_ADDRESS

```
- `conftest.py ` :pytest charge toujours les conftest.py avant les tests

### Brancher le vrai contrat

1. Récupérez l'adresse de déploiement et l'ABI exportée par Remix
   (`ModelRegistry.sol` → onglet "Compile" → "ABI").
2. Remplacez `contracts/ModelRegistry.abi.json` par cet export exact.
   **Le fichier fourni ici est reconstruit à la main depuis le cahier des
   charges, uniquement pour que le backend tourne dès maintenant — à
   remplacer dès que le contrat est compilé.**
3. Renseignez `CONTRACT_ADDRESS` dans `.env`.

## Lancer l'API

```bash
uvicorn app.main:app --reload --port 8000
```

Documentation interactive : http://localhost:8000/docs

Rafraîchir l'index de recherche (à planifier en cron, ou appeler après
chaque démo) :

```bash
curl -X POST http://localhost:8000/index/sync
```

## CLI `vmc`

```bash
python3 cli/vmc.py hash model.pkl
python3 cli/vmc.py verify model.pkl
python3 cli/vmc.py validate-card model_card.json --type model
python3 cli/vmc.py validate-card dataset_card.json --type dataset
python3 cli/vmc.py show 1
```

`vmc verify` reproduit l'algorithme de vérification du §5.4 : hash local →
`verifyModel(hash)` → `getModel(id)` → téléchargement de la card via
`cardURI` → comparaison avec `cardHash`. Code de sortie non nul si le
fichier est "non vérifié" — utilisable directement dans un pipeline CI/CD
(acteur "Utilisateur" du §4.1).

## Tests

```bash
pytest tests/ -q
```

Les tests couvrent le hashing et la validation des schémas (aucun appel
réseau/RPC requis). Ils illustrent aussi la propriété du §5.2 : modifier un
seul octet d'une card change entièrement son SHA-256.

## Schémas JSON (section 5.2)

- `schemas/model_card.schema.json`
- `schemas/dataset_card.schema.json`
- Exemples valides : `examples/model_card.example.json`,
  `examples/dataset_card.example.json`

Règles de validation choisies :
- `weights_sha256` / `dataset_sha256` / `data_sha256` : regex `^[a-f0-9]{64}$`
  (SHA-256 hexadécimal minuscule, sans préfixe `0x` — la conversion en
  `bytes32` se fait côté `app/hashing.hex_to_bytes32` avant l'appel au
  contrat).
- `additionalProperties: false` partout : une card ne peut pas contenir de
  champ inattendu, pour que son hash reste prévisible et son schéma stable.
- Le hash d'une card est **toujours** calculé sur les octets bruts reçus,
  avant tout `json.loads` — un reformatage change le hash (§5.2).

## Arborescence

```
vmc-backend/
├── app/
│   ├── config.py       # réglages (RPC, adresse contrat, chemins)
│   ├── hashing.py       # SHA-256 fichier/bytes, conversions bytes32
│   ├── validation.py     # validation JSON Schema des cards
│   ├── blockchain.py     # lecture on-chain (web3.py) + fetch/compare card
│   ├── indexer.py       # index SQLite via événements (recherche, historique)
│   ├── api_models.py     # schémas Pydantic des réponses API
│   └── main.py         # routes FastAPI
├── cli/vmc.py          # CLI (hash, verify, validate-card, show)
├── schemas/            # JSON Schema des cards
├── contracts/          # ABI du contrat (à remplacer par l'export Remix)
├── examples/           # cards d'exemple valides
├── tests/              # tests pytest (hashing + validation)
├── requirements.txt
└── .env.example
```

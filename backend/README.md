# VerifiableModelCards — Backend Python

Backend du projet **VerifiableModelCards** (module Technologie Blockchain,
ENSA El Jadida, 2026/2027) : génération et validation des cards, lecture du
registre on-chain, index de recherche et CLI `vmc`.

**Le backend ne détient aucune clé privée et n'écrit jamais sur la
blockchain.** Toutes les écritures (`registerDataset`, `registerModel`,
`attest`, `deprecate`) sont signées côté client par MetaMask dans la dApp.
Il ne reçoit jamais les fichiers (poids, données) : seulement leurs hashes,
calculés localement.

## Installation

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1          # Linux/macOS : source .venv/bin/activate
pip install -r requirements.txt
Copy-Item .env.example .env          # Linux/macOS : cp .env.example .env
```

`.env.example` contient déjà l'adresse du contrat déployé sur Sepolia et un
RPC public (voir `../contracts/deployments.md`). Aucune valeur secrète.

Après un redéploiement du contrat : recopier `../contracts/abi/ModelRegistry.json`
vers `contracts/ModelRegistry.abi.json` (sans la modifier à la main) et mettre
à jour `CONTRACT_ADDRESS` et `INDEX_FROM_BLOCK`.

## Lancer l'API

```bash
uvicorn app.main:app --reload --port 8000
```

Documentation interactive : http://localhost:8000/docs

## Endpoints

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/health` | Vérifie que le serveur répond |
| POST | `/cards/dataset/generate` | Champs JSON → `{card, json, sha256}` (card validée) |
| POST | `/cards/model/generate` | Idem pour une model card |
| POST | `/cards/{model\|dataset}/validate` | Fichier de card (multipart) → valide ? + SHA-256 |
| GET | `/verify/{weights_sha256}` | Vérification complète : `verified`, `not_verified`, `card_mismatch`, `card_unreachable` |
| GET | `/models/{id}` | Fiche on-chain d'un modèle + attestations |
| GET | `/datasets/{id}` | Fiche on-chain d'un dataset |
| GET | `/models?search=` | Recherche par nom, version ou début de hash (vide = tous) |
| GET | `/datasets?search=` | Recherche par nom ou début de hash (vide = tous) |
| GET | `/history?limit=` | Historique des enregistrements, le plus récent d'abord |
| POST | `/index/sync` | Force la synchronisation de l'index |

**Génération d'une card.** Le corps contient les champs du schéma, sans
`schema_version` (ajouté par le backend). Le backend retire les espaces et les
champs optionnels vides, range les clés dans l'ordre du schéma, valide, puis
renvoie :
- `card` : l'objet validé ;
- `json` : le **texte exact** à publier (GitHub, IPFS…) ;
- `sha256` : le SHA-256 de ce texte (octets UTF-8), c'est-à-dire le `cardHash`
  à passer à `registerDataset` / `registerModel`.

**Erreurs** (format commun) :
- `400` hash mal formé ; `404` ID inconnu dans le registre ;
  `502` blockchain injoignable → `{"detail": "..."}` ;
- `422` card ou requête invalide →
  `{"detail": "...", "issues": [{"field": "model.weights_sha256", "message": "..."}]}`.

**Index de recherche.** Le contrat ne permet pas de chercher par nom ni de lire
l'historique en une seule requête : le backend lit les événements (`ModelRegistered`, `DatasetRegistered`,
`ModelAttested`, `ModelDeprecated`) et les range dans une base SQLite
(`data/index.sqlite3`). L'index se met à jour automatiquement avant chaque
recherche (au plus une fois toutes les 15 s). Les 5 derniers blocs sont ignorés
(nœuds RPC pas tous synchronisés) et la lecture se fait par tranches de 5 000
blocs. La source de vérité reste toujours le contrat.

## CLI `vmc`

```bash
python cli/vmc.py hash model.pkl
python cli/vmc.py verify model.pkl
python cli/vmc.py verify data.csv
python cli/vmc.py validate-card model_card.json --type model
python cli/vmc.py validate-card dataset_card.json --type dataset
python cli/vmc.py show 1
```

`vmc verify` reproduit l'algorithme de vérification : hash local →
`verifyModel(hash)` → `getModel(id)` → téléchargement de la card via
`cardURI` → comparaison avec `cardHash`. Si le hash n'est pas celui d'un
modèle, il est cherché parmi les datasets (`datasetIdByHash` → `getDataset`
→ même contrôle de la dataset card) : `vmc verify data.csv` fonctionne aussi.
Code de sortie non nul si le fichier est « non vérifié » ou si sa card est
modifiée ou inaccessible : utilisable dans un pipeline CI/CD.

## Tests

```bash
pytest
```

Aucun appel réseau : la blockchain est simulée (monkeypatch) et l'index
utilise une base temporaire. Les tests couvrent le hashing, la validation et la
génération des cards, les codes d'erreur de l'API, l'algorithme de
vérification (fichier modifié, card altérée, modèle déprécié) et la recherche.

## Schémas JSON

- `schemas/model_card.schema.json`, `schemas/dataset_card.schema.json`
- Exemples valides : `examples/*.example.json`

Règles :
- hashes (`weights_sha256`, `dataset_sha256`, `data_sha256`) : format commun
  `^0x[a-f0-9]{64}$` (identique au `bytes32` du contrat et au frontend) ;
- `training_data.dataset_id` est optionnel : il est inconnu quand le dataset
  est enregistré en même temps que le modèle (le lien fiable est alors le
  `datasetId` on-chain) ;
- `additionalProperties: false` partout : pas de champ inattendu ;
- le hash d'une card est **toujours** calculé sur les octets bruts, avant tout
  `json.loads` : un reformatage change le hash.

## Arborescence

```
backend/
├── app/
│   ├── config.py        # réglages (RPC, adresse contrat, chemins)
│   ├── hashing.py       # SHA-256 fichier/bytes (format 0x), conversions bytes32
│   ├── validation.py    # validation et génération des cards (JSON Schema)
│   ├── blockchain.py    # lecture on-chain (web3.py) + fetch/compare card
│   ├── indexer.py       # index SQLite via événements (recherche, historique)
│   ├── api_models.py    # schémas Pydantic des réponses API
│   └── main.py          # routes FastAPI
├── cli/vmc.py           # CLI (hash, verify, validate-card, show)
├── schemas/             # JSON Schema des cards
├── contracts/           # copie de l'ABI de référence (../contracts/abi/)
├── examples/            # cards d'exemple valides
├── tests/               # tests pytest
├── requirements.txt
└── .env.example
```

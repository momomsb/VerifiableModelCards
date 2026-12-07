# VerifiableModelCards

**Is this AI model really the one its author published?**

VerifiableModelCards is an open-source registry that anchors the SHA-256 fingerprints of AI models,
their [model cards](https://arxiv.org/abs/1810.03993) and their datasets on Ethereum (Sepolia
testnet). Anyone who downloads a model can check that the file is unchanged, which address
registered it and when. Checking needs no wallet and no fee.

![Verification of a published model in demo mode](docs/images/verify.png)

## Features

- **Local fingerprints.** Files are hashed in the browser or by the command line tool. Weights and
  data are never uploaded.
- **Verification** of a weights file or a data file, including the integrity of its published card.
- **Publication** of a dataset and a model in one guided flow, signed with MetaMask. Cards are
  generated and validated against a JSON Schema.
- **Provenance.** Each model is linked on-chain to its dataset and, optionally, to a parent model.
- **Life cycle.** Creators can deprecate a model; authorised auditors can attest one.
- **Command line tool** with exit codes suited to CI/CD pipelines.

The web interface is available in French (default) and English. The command line messages are in
French.

## Architecture

```mermaid
flowchart LR
    F[Local file] -->|SHA-256| W[Web app<br/>React, TypeScript]
    F -->|SHA-256| C[vmc command line<br/>Python]
    W -->|read: RPC<br/>write: MetaMask| R[(ModelRegistry<br/>Solidity, Sepolia)]
    C -->|read| R
    W -->|generate cards| B[API<br/>FastAPI]
    B -->|read and index events| R
    W -.->|fetch card, compare hash| S[Off-chain storage<br/>IPFS, GitHub...]
    C -.->|fetch card, compare hash| S
```

| Folder | Content | Documentation (in French) |
|---|---|---|
| `contracts/` | `ModelRegistry` smart contract, ABI, tests | [API reference](contracts/API_REFERENCE.md), [deployments](contracts/deployments.md) |
| `backend/` | Card generation and validation, search index, `vmc` | [README](backend/README.md) |
| `frontend/` | Web application | [README](frontend/README.md) |

The backend is read-only and holds no private key. Verification in the web app reads the contract
directly, so it keeps working when the backend is down.

Deployed contract:
[`0x378bfB121EE5B84c88729091c192ef9b6b27e8aD`](https://sepolia.etherscan.io/address/0x378bfB121EE5B84c88729091c192ef9b6b27e8aD)
(Sepolia).

## Quick start: demo mode

Demo mode simulates the registry and the API. It needs no wallet, no backend and no blockchain
access. Requires Node.js 22.13+ (22.x) or 24+.

```bash
git clone https://github.com/momomsb/VerifiableModelCards.git
cd VerifiableModelCards/frontend
npm ci
cp .env.example .env
npm run dev
```

Open the address shown in the terminal, go to **Vérifier** and try the sample files: a published
model, a deprecated one, one whose card was altered, and an unknown file.

## Using the Sepolia registry

1. Start the backend (Python 3.11+), from the repository root:

   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate      # Windows PowerShell: .venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   cp .env.example .env
   uvicorn app.main:app --port 8000
   ```

2. Set `VITE_USE_MOCKS=false` in `frontend/.env`, then restart `npm run dev`.
3. To publish, use MetaMask on Sepolia with some test ETH.

## Command line

From `backend/`, with the virtual environment active and `.env` created:

```bash
python cli/vmc.py show 1                  # registry record of model 1
python cli/vmc.py hash model.pkl          # local SHA-256
python cli/vmc.py verify model.pkl        # model or dataset file
python cli/vmc.py validate-card examples/model_card.example.json --type model
```

`verify` returns a non-zero exit code when the file is unknown, or when its card was altered or
cannot be fetched.

## Tests

```bash
cd frontend && npm test       # Vitest
cd backend && pytest          # no network access needed
```

Both suites run on GitHub Actions. The contract tests in `contracts/tests/` run in Remix with the
*Solidity Unit Testing* plugin.

## Scope

A registry entry proves that a file and its card are unchanged since a given date, and which
Ethereum address registered them. The accuracy of what a card states remains the responsibility of
its author. The current deployment targets a test network.

## Citation

See [CITATION.cff](CITATION.cff), or use *Cite this repository* on GitHub.

## License

[MIT](LICENSE)

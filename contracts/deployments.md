# Déploiements de `ModelRegistry`

## Déploiement actuel (Sepolia)

| Champ | Valeur |
|---|---|
| Adresse | `0x378bfB121EE5B84c88729091c192ef9b6b27e8aD` |
| Bloc de déploiement | `12224771` (sert de `INDEX_FROM_BLOCK` au backend) |
| Transaction | `0xd3a453208efb5cd6dcfb27b539e559fb4cea89a2a9f927c3c6035261457b3de6` |
| Déployeur (admin) | `0x579efecef804952D4AFA8CC89Da70Ecd69BA1497` |
| Date | 2026-11-27 17:41:36 UTC |
| Compilateur | solc 0.8.30, EVM osaka, optimiseur désactivé (Remix 2.6.17) |
| OpenZeppelin | 5.x (AccessControl) |
| Coût | 19 750 145 gas × 1,5 gwei ≈ 0,0296 SepoliaETH |
| Etherscan | https://sepolia.etherscan.io/address/0x378bfB121EE5B84c88729091c192ef9b6b27e8aD |

## Procédure (Remix + MetaMask)

1. **Compiler** : ouvrir `contracts/ModelRegistry.sol` dans Remix, onglet *Solidity Compiler*,
   version 0.8.30, puis *Compile*. Remix télécharge OpenZeppelin tout seul.
2. **Tester** : activer le plugin *Solidity Unit Testing*, choisir le dossier `contracts/tests`
   et lancer `ModelRegistry_test.sol`. Les 17 tests doivent passer.
3. **Déployer** : onglet *Deploy & Run*, environnement *Injected Provider – MetaMask*, réseau
   Sepolia, contrat `ModelRegistry`, puis *Deploy* et confirmer dans MetaMask.
4. **Noter** l'adresse, le bloc, la transaction et le compte déployeur dans le tableau ci-dessus.
5. **Exporter l'ABI** (onglet *Solidity Compiler* → *ABI*) vers `contracts/abi/ModelRegistry.json`,
   puis la recopier sans modification vers :
   - `backend/contracts/ModelRegistry.abi.json`
   - `frontend/src/contracts/ModelRegistry.json`
6. **Configurer** les `.env` : `CONTRACT_ADDRESS` et `INDEX_FROM_BLOCK` (backend),
   `VITE_REGISTRY_ADDRESS` (frontend).
7. **Auditeur (optionnel)** : le déployeur possède `DEFAULT_ADMIN_ROLE`. Pour autoriser un
   auditeur, appeler `grantRole(AUDITOR_ROLE(), <adresse>)`.

## Historique

| Date | Adresse | Remarque |
|---|---|---|
| 2026-11-27 | `0x378bfB121EE5B84c88729091c192ef9b6b27e8aD` | Premier déploiement (bloc 12224771). Vérifié : modelCount = 0, déployeur admin. |

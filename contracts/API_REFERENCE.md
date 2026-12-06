# Référence API — `ModelRegistry`

Réseau : **Sepolia** (chainId 11155111). Adresse et bloc de déploiement : voir
[deployments.md](deployments.md). ABI de référence : [abi/ModelRegistry.json](abi/ModelRegistry.json).

Les identifiants de dataset et de modèle commencent à `1`. La valeur `0` signifie donc « absent / inconnu ».

## Constructeur

| Signature | Retour | Description |
|---|---|---|
| `constructor()` | Aucun | Donne le rôle administrateur `DEFAULT_ADMIN_ROLE` au compte qui déploie le contrat. |

## Écriture : datasets et modèles

| Fonction | Paramètres | Retour | Description |
|---|---|---|---|
| `registerDataset(bytes32 dataHash, bytes32 cardHash, string cardURI, string name)` | `dataHash` : SHA-256 du fichier dataset ; `cardHash` : SHA-256 brut de sa dataset card ; `cardURI` : URL/IPFS de la card ; `name` : nom du dataset | `uint256 id` | Enregistre un dataset et renvoie son nouvel identifiant. Refuse les hashes nuls, les datasets déjà connus, ou un nom/URI vides. Émet `DatasetRegistered`. |
| `registerModel(bytes32 weightsHash, bytes32 cardHash, string cardURI, string name, string version, uint256 datasetId, uint256 parentId)` | `weightsHash` : SHA-256 des poids ; `cardHash` : SHA-256 brut de la model card ; `cardURI` : URL/IPFS de la card ; `name` : nom ; `version` : version ; `datasetId` : ID du dataset lié ; `parentId` : ID du modèle parent, ou `0` | `uint256 id` | Enregistre un modèle, son dataset source et éventuellement son parent. Le dataset et le parent doivent exister. Un même hash de poids ne peut être enregistré qu’une fois. Émet `ModelRegistered`. |
| `attest(uint256 modelId, bytes32 reportHash, string reportURI)` | `modelId` : ID du modèle ; `reportHash` : SHA-256 du rapport ; `reportURI` : URL/IPFS du rapport | Aucun | Ajoute une attestation au modèle. Réservé aux comptes ayant `AUDITOR_ROLE`. Émet `ModelAttested`. |
| `deprecate(uint256 modelId, string reason)` | `modelId` : ID du modèle ; `reason` : motif de dépréciation | Aucun | Marque le modèle comme déprécié. Seul son créateur peut l’appeler et le modèle ne doit pas déjà être déprécié. Émet `ModelDeprecated`. |

## Lecture : recherche et fiches

Les fonctions `view` sont gratuites lorsqu’elles sont appelées en lecture (depuis Remix, le frontend ou le backend). Elles ne modifient pas la blockchain.

| Fonction | Paramètres | Retour | Description |
|---|---|---|---|
| `verifyModel(bytes32 weightsHash)` | `weightsHash` : SHA-256 des poids | `uint256` | Renvoie l’ID du modèle correspondant au hash ; renvoie `0` si ce hash n’est pas enregistré. |
| `getModel(uint256 modelId)` | `modelId` : ID du modèle | `Model` | Renvoie la fiche complète du modèle. Échoue si l’ID est inconnu. Voir la structure `Model` ci-dessous. |
| `getDataset(uint256 datasetId)` | `datasetId` : ID du dataset | `Dataset` | Renvoie la fiche complète du dataset. Échoue si l’ID est inconnu. Voir la structure `Dataset`. |
| `getAttestations(uint256 modelId)` | `modelId` : ID du modèle | `Attestation[]` | Renvoie toutes les attestations enregistrées pour ce modèle. Échoue si l’ID est inconnu. |
| `datasetCount()` | Aucun | `uint256` | Nombre total de datasets enregistrés. |
| `modelCount()` | Aucun | `uint256` | Nombre total de modèles enregistrés. |
| `datasetIdByHash(bytes32 dataHash)` | `dataHash` : SHA-256 du dataset | `uint256` | Renvoie l’ID du dataset associé, ou `0` s’il est inconnu. |
| `modelIdByWeightsHash(bytes32 weightsHash)` | `weightsHash` : SHA-256 des poids | `uint256` | Renvoie l’ID du modèle associé, ou `0` s’il est inconnu. |
| `datasets(uint256 id)` | `id` : ID du dataset | Champs de `Dataset` | Getter public généré par Solidity pour consulter un dataset par son ID. |
| `models(uint256 id)` | `id` : ID du modèle | Champs de `Model` | Getter public généré par Solidity pour consulter un modèle par son ID. |

## Gestion des rôles (héritée de `AccessControl`)

| Fonction | Paramètres | Retour | Description |
|---|---|---|---|
| `AUDITOR_ROLE()` | Aucun | `bytes32` | Renvoie l’identifiant du rôle auditeur : `keccak256("AUDITOR_ROLE")`. Utilisez cette valeur dans `grantRole`. |
| `hasRole(bytes32 role, address account)` | `role` : identifiant de rôle ; `account` : adresse Ethereum | `bool` | Indique si une adresse possède le rôle demandé. |
| `grantRole(bytes32 role, address account)` | `role` : rôle à attribuer ; `account` : adresse à autoriser | Aucun | Attribue un rôle. Seul l’administrateur du rôle peut l’appeler. Pour un auditeur, utilisez `AUDITOR_ROLE()` comme premier paramètre. |
| `revokeRole(bytes32 role, address account)` | `role` : rôle à retirer ; `account` : adresse concernée | Aucun | Retire un rôle. Seul l’administrateur du rôle peut l’appeler. |
| `renounceRole(bytes32 role, address callerConfirmation)` | `role` : rôle abandonné ; `callerConfirmation` : doit être l’adresse de l’appelant | Aucun | Permet à un compte d’abandonner son propre rôle. |
| `getRoleAdmin(bytes32 role)` | `role` : identifiant du rôle | `bytes32` | Renvoie le rôle autorisé à gérer le rôle demandé. Par défaut, c’est `DEFAULT_ADMIN_ROLE`. |
| `DEFAULT_ADMIN_ROLE()` | Aucun | `bytes32` | Renvoie le rôle administrateur par défaut : `0x00…00`. Le déployeur le possède initialement. |
| `supportsInterface(bytes4 interfaceId)` | `interfaceId` : identifiant ERC-165 | `bool` | Indique si le contrat implémente une interface donnée, notamment AccessControl/ERC-165. |

## Structures retournées

### `Dataset`

| Champ | Type | Signification |
|---|---|---|
| `dataHash` | `bytes32` | SHA-256 du fichier dataset. |
| `cardHash` | `bytes32` | SHA-256 des octets bruts de la dataset card. |
| `cardURI` | `string` | Adresse HTTP(S) ou IPFS de la dataset card. |
| `name` | `string` | Nom du dataset. |
| `creator` | `address` | Adresse qui a enregistré le dataset. |
| `timestamp` | `uint256` | Date d’enregistrement en temps Unix (secondes). |

### `Model`

| Champ | Type | Signification |
|---|---|---|
| `weightsHash` | `bytes32` | SHA-256 du fichier des poids du modèle. |
| `cardHash` | `bytes32` | SHA-256 des octets bruts de la model card. |
| `cardURI` | `string` | Adresse HTTP(S) ou IPFS de la model card. |
| `name` | `string` | Nom du modèle. |
| `version` | `string` | Version déclarée du modèle. |
| `datasetId` | `uint256` | Dataset source lié au modèle. |
| `parentId` | `uint256` | Modèle parent, ou `0` si aucun. |
| `creator` | `address` | Adresse qui a enregistré le modèle. |
| `timestamp` | `uint256` | Date d’enregistrement en temps Unix (secondes). |
| `deprecated` | `bool` | `true` lorsque le créateur a déprécié le modèle. |

### `Attestation`

| Champ | Type | Signification |
|---|---|---|
| `auditor` | `address` | Adresse de l’auditeur autorisé. |
| `reportHash` | `bytes32` | SHA-256 du rapport d’audit. |
| `reportURI` | `string` | Adresse HTTP(S) ou IPFS du rapport. |
| `timestamp` | `uint256` | Date de l’attestation en temps Unix (secondes). |

## Événements

| Événement | Description |
|---|---|
| `DatasetRegistered(uint256 id, bytes32 dataHash, address creator)` | Émis après l’enregistrement d’un dataset. |
| `ModelRegistered(uint256 id, bytes32 weightsHash, uint256 datasetId, address creator)` | Émis après l’enregistrement d’un modèle. |
| `ModelAttested(uint256 modelId, address auditor, bytes32 reportHash)` | Émis lorsqu’un auditeur atteste un modèle. |
| `ModelDeprecated(uint256 modelId, string reason)` | Émis lorsqu’un créateur déprécie son modèle. |

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// Tests unitaires pour le plugin « Solidity Unit Testing » de Remix.
// Chaque test part d'un registre neuf (beforeEach) : l'ordre d'exécution n'a pas d'importance.
// Le contrat de test déploie le registre : c'est donc lui le msg.sender (créateur et admin).
import "remix_tests.sol";
import "../ModelRegistry.sol";
import "./Outsider.sol";

contract ModelRegistryTest {
    ModelRegistry registry;
    Outsider outsider;

    bytes32 constant DATA_HASH = sha256("iris.csv");
    bytes32 constant DATA_CARD_HASH = sha256("dataset_card.json");
    bytes32 constant WEIGHTS_HASH = sha256("model.pkl");
    bytes32 constant MODEL_CARD_HASH = sha256("model_card.json");
    string constant DATA_CARD_URI = "https://example.org/dataset_card.json";
    string constant MODEL_CARD_URI = "https://example.org/model_card.json";

    function beforeEach() public {
        registry = new ModelRegistry();
        outsider = new Outsider();
    }

    // ---------- Helpers ----------

    function _registerIrisDataset() internal returns (uint256) {
        return registry.registerDataset(DATA_HASH, DATA_CARD_HASH, DATA_CARD_URI, "iris-dataset");
    }

    function _registerIrisModel(uint256 datasetId) internal returns (uint256) {
        return registry.registerModel(
            WEIGHTS_HASH, MODEL_CARD_HASH, MODEL_CARD_URI, "iris-classifier", "1.0.0", datasetId, 0
        );
    }

    // ---------- Datasets ----------

    function registerDatasetStoresFields() public {
        uint256 id = _registerIrisDataset();
        Assert.equal(id, uint256(1), "le premier ID doit valoir 1");
        Assert.equal(registry.datasetCount(), uint256(1), "datasetCount doit valoir 1");
        Assert.equal(registry.datasetIdByHash(DATA_HASH), id, "datasetIdByHash doit retrouver l'ID");

        ModelRegistry.Dataset memory d = registry.getDataset(id);
        Assert.equal(d.dataHash, DATA_HASH, "dataHash");
        Assert.equal(d.cardHash, DATA_CARD_HASH, "cardHash");
        Assert.equal(d.cardURI, DATA_CARD_URI, "cardURI");
        Assert.equal(d.name, "iris-dataset", "name");
        Assert.equal(d.creator, address(this), "creator = msg.sender");
        Assert.equal(d.timestamp, block.timestamp, "timestamp = block.timestamp");
    }

    function registerDatasetRejectsDuplicate() public {
        _registerIrisDataset();
        try registry.registerDataset(DATA_HASH, DATA_CARD_HASH, DATA_CARD_URI, "copie") {
            Assert.ok(false, "un dataset deja enregistre doit etre refuse");
        } catch Error(string memory reason) {
            Assert.equal(reason, "dataset already registered", "raison du refus");
        }
    }

    function registerDatasetRejectsNullHash() public {
        try registry.registerDataset(bytes32(0), DATA_CARD_HASH, DATA_CARD_URI, "iris-dataset") {
            Assert.ok(false, "un hash nul doit etre refuse");
        } catch Error(string memory reason) {
            Assert.equal(reason, "null hash", "raison du refus");
        }
    }

    function registerDatasetRejectsMissingMetadata() public {
        try registry.registerDataset(DATA_HASH, DATA_CARD_HASH, "", "iris-dataset") {
            Assert.ok(false, "une cardURI vide doit etre refusee");
        } catch Error(string memory reason) {
            Assert.equal(reason, "missing metadata", "raison du refus");
        }
    }

    function getDatasetRejectsUnknownId() public {
        try registry.getDataset(1) {
            Assert.ok(false, "un ID inconnu doit etre refuse");
        } catch Error(string memory reason) {
            Assert.equal(reason, "unknown dataset", "raison du refus");
        }
    }

    // ---------- Modèles ----------

    function registerModelStoresFieldsAndVerifies() public {
        uint256 datasetId = _registerIrisDataset();
        uint256 id = _registerIrisModel(datasetId);
        Assert.equal(id, uint256(1), "le premier ID doit valoir 1");
        Assert.equal(registry.verifyModel(WEIGHTS_HASH), id, "verifyModel doit retrouver l'ID");

        ModelRegistry.Model memory m = registry.getModel(id);
        Assert.equal(m.weightsHash, WEIGHTS_HASH, "weightsHash");
        Assert.equal(m.cardHash, MODEL_CARD_HASH, "cardHash");
        Assert.equal(m.cardURI, MODEL_CARD_URI, "cardURI");
        Assert.equal(m.name, "iris-classifier", "name");
        Assert.equal(m.version, "1.0.0", "version");
        Assert.equal(m.datasetId, datasetId, "lignee modele -> dataset");
        Assert.equal(m.parentId, uint256(0), "pas de parent");
        Assert.equal(m.creator, address(this), "creator = msg.sender");
        Assert.equal(m.deprecated, false, "pas deprecie a l'enregistrement");
    }

    /// Démo 3 : un fichier modifié (hash différent) n'est pas reconnu.
    function verifyModelReturnsZeroForUnknownHash() public {
        _registerIrisModel(_registerIrisDataset());
        Assert.equal(registry.verifyModel(sha256("model.pkl modifie")), uint256(0), "hash inconnu -> 0");
    }

    /// Démo 5 : réenregistrer le même hash est refusé.
    function registerModelRejectsDuplicate() public {
        uint256 datasetId = _registerIrisDataset();
        _registerIrisModel(datasetId);
        try registry.registerModel(WEIGHTS_HASH, MODEL_CARD_HASH, MODEL_CARD_URI, "copie", "1.0.0", datasetId, 0) {
            Assert.ok(false, "un modele deja enregistre doit etre refuse");
        } catch Error(string memory reason) {
            Assert.equal(reason, "model already registered", "raison du refus");
        }
    }

    function registerModelRejectsUnknownDataset() public {
        try registry.registerModel(WEIGHTS_HASH, MODEL_CARD_HASH, MODEL_CARD_URI, "iris-classifier", "1.0.0", 0, 0) {
            Assert.ok(false, "datasetId = 0 doit etre refuse");
        } catch Error(string memory reason) {
            Assert.equal(reason, "unknown dataset", "raison du refus");
        }
    }

    function registerModelRejectsUnknownParent() public {
        uint256 datasetId = _registerIrisDataset();
        try registry.registerModel(WEIGHTS_HASH, MODEL_CARD_HASH, MODEL_CARD_URI, "iris-classifier", "1.0.0", datasetId, 5) {
            Assert.ok(false, "un parent inconnu doit etre refuse");
        } catch Error(string memory reason) {
            Assert.equal(reason, "unknown parent", "raison du refus");
        }
    }

    function registerModelAcceptsKnownParent() public {
        uint256 datasetId = _registerIrisDataset();
        uint256 parentId = _registerIrisModel(datasetId);
        uint256 childId = registry.registerModel(
            sha256("model_v2.pkl"), MODEL_CARD_HASH, MODEL_CARD_URI, "iris-classifier", "2.0.0", datasetId, parentId
        );
        Assert.equal(registry.getModel(childId).parentId, parentId, "parentId enregistre");
    }

    function getModelRejectsUnknownId() public {
        try registry.getModel(1) {
            Assert.ok(false, "un ID inconnu doit etre refuse");
        } catch Error(string memory reason) {
            Assert.equal(reason, "unknown model", "raison du refus");
        }
    }

    // ---------- Dépréciation (démo 6) ----------

    function creatorCanDeprecate() public {
        uint256 id = _registerIrisModel(_registerIrisDataset());
        registry.deprecate(id, "biais detecte");
        Assert.equal(registry.getModel(id).deprecated, true, "le modele doit etre deprecie");
    }

    function deprecateRejectsSecondCall() public {
        uint256 id = _registerIrisModel(_registerIrisDataset());
        registry.deprecate(id, "biais detecte");
        try registry.deprecate(id, "encore") {
            Assert.ok(false, "une seconde depreciation doit etre refusee");
        } catch Error(string memory reason) {
            Assert.equal(reason, "already deprecated", "raison du refus");
        }
    }

    function nonCreatorCannotDeprecate() public {
        uint256 id = _registerIrisModel(_registerIrisDataset());
        Assert.equal(outsider.tryDeprecate(registry, id), "not creator", "seul le createur peut deprecier");
        Assert.equal(registry.getModel(id).deprecated, false, "le modele ne doit pas etre deprecie");
    }

    // ---------- Attestations ----------

    function attestRequiresAuditorRole() public {
        uint256 id = _registerIrisModel(_registerIrisDataset());
        Assert.equal(outsider.tryAttest(registry, id), false, "sans AUDITOR_ROLE, attest doit echouer");
        Assert.equal(registry.getAttestations(id).length, uint256(0), "aucune attestation");
    }

    function auditorCanAttest() public {
        uint256 id = _registerIrisModel(_registerIrisDataset());
        // Le contrat de test est admin (il a déployé le registre) : il donne le rôle à Outsider.
        registry.grantRole(registry.AUDITOR_ROLE(), address(outsider));
        Assert.equal(outsider.tryAttest(registry, id), true, "un auditeur peut attester");

        ModelRegistry.Attestation[] memory list = registry.getAttestations(id);
        Assert.equal(list.length, uint256(1), "une attestation");
        Assert.equal(list[0].auditor, address(outsider), "auditor = msg.sender");
        Assert.equal(list[0].reportHash, sha256("rapport"), "reportHash");
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * Immutable registry for dataset/model fingerprints and their provenance.
 * File storage is intentionally off-chain; only SHA-256 digests and URIs live here.
 */
contract ModelRegistry is AccessControl {
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");

    struct Dataset {
        bytes32 dataHash;
        bytes32 cardHash;
        string cardURI;
        string name;
        address creator;
        uint256 timestamp;
    }

    struct Model {
        bytes32 weightsHash;
        bytes32 cardHash;
        string cardURI;
        string name;
        string version;
        uint256 datasetId;
        uint256 parentId;
        address creator;
        uint256 timestamp;
        bool deprecated;
    }

    struct Attestation {
        address auditor;
        bytes32 reportHash;
        string reportURI;
        uint256 timestamp;
    }

    uint256 public datasetCount;
    uint256 public modelCount;
    mapping(uint256 => Dataset) public datasets;
    mapping(uint256 => Model) public models;
    mapping(bytes32 => uint256) public datasetIdByHash;
    mapping(bytes32 => uint256) public modelIdByWeightsHash;
    mapping(uint256 => Attestation[]) private attestations;

    event DatasetRegistered(uint256 indexed id, bytes32 indexed dataHash, address indexed creator);
    event ModelRegistered(uint256 indexed id, bytes32 indexed weightsHash, uint256 indexed datasetId, address creator);
    event ModelAttested(uint256 indexed modelId, address indexed auditor, bytes32 reportHash);
    event ModelDeprecated(uint256 indexed modelId, string reason);

    constructor() { _grantRole(DEFAULT_ADMIN_ROLE, msg.sender); }

    function registerDataset(bytes32 dataHash, bytes32 cardHash, string calldata cardURI, string calldata name)
        external returns (uint256 id)
    {
        require(dataHash != bytes32(0) && cardHash != bytes32(0), "null hash");
        require(datasetIdByHash[dataHash] == 0, "dataset already registered");
        require(bytes(cardURI).length > 0 && bytes(name).length > 0, "missing metadata");
        id = ++datasetCount;
        datasets[id] = Dataset(dataHash, cardHash, cardURI, name, msg.sender, block.timestamp);
        datasetIdByHash[dataHash] = id;
        emit DatasetRegistered(id, dataHash, msg.sender);
    }

    function registerModel(
        bytes32 weightsHash, bytes32 cardHash, string calldata cardURI, string calldata name,
        string calldata version, uint256 datasetId, uint256 parentId
    ) external returns (uint256 id) {
        require(weightsHash != bytes32(0) && cardHash != bytes32(0), "null hash");
        require(modelIdByWeightsHash[weightsHash] == 0, "model already registered");
        require(datasetId > 0 && datasetId <= datasetCount, "unknown dataset");
        require(parentId == 0 || parentId <= modelCount, "unknown parent");
        require(bytes(cardURI).length > 0 && bytes(name).length > 0, "missing metadata");
        id = ++modelCount;
        models[id] = Model(weightsHash, cardHash, cardURI, name, version, datasetId, parentId, msg.sender, block.timestamp, false);
        modelIdByWeightsHash[weightsHash] = id;
        emit ModelRegistered(id, weightsHash, datasetId, msg.sender);
    }

    function attest(uint256 modelId, bytes32 reportHash, string calldata reportURI) external onlyRole(AUDITOR_ROLE) {
        _requireModel(modelId);
        require(reportHash != bytes32(0) && bytes(reportURI).length > 0, "missing report");
        attestations[modelId].push(Attestation(msg.sender, reportHash, reportURI, block.timestamp));
        emit ModelAttested(modelId, msg.sender, reportHash);
    }

    function deprecate(uint256 modelId, string calldata reason) external {
        _requireModel(modelId);
        require(models[modelId].creator == msg.sender, "not creator");
        require(!models[modelId].deprecated, "already deprecated");
        models[modelId].deprecated = true;
        emit ModelDeprecated(modelId, reason);
    }

    function verifyModel(bytes32 weightsHash) external view returns (uint256) { return modelIdByWeightsHash[weightsHash]; }
    function getModel(uint256 modelId) external view returns (Model memory) { _requireModel(modelId); return models[modelId]; }
    function getDataset(uint256 datasetId) external view returns (Dataset memory) { _requireDataset(datasetId); return datasets[datasetId]; }
    function getAttestations(uint256 modelId) external view returns (Attestation[] memory) { _requireModel(modelId); return attestations[modelId]; }
    function _requireModel(uint256 id) private view { require(id > 0 && id <= modelCount, "unknown model"); }
    function _requireDataset(uint256 id) private view { require(id > 0 && id <= datasetCount, "unknown dataset"); }
}

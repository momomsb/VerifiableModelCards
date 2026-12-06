// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../ModelRegistry.sol";

/// Helper des tests : appelle le registre depuis une autre adresse que le contrat de test.
/// Il est dans son propre fichier, car Remix traite chaque contrat d'un fichier *_test.sol
/// comme un contrat de test.
contract Outsider {
    function tryDeprecate(ModelRegistry registry, uint256 modelId) external returns (string memory) {
        try registry.deprecate(modelId, "test") {
            return "";
        } catch Error(string memory reason) {
            return reason;
        }
    }

    function tryAttest(ModelRegistry registry, uint256 modelId) external returns (bool) {
        try registry.attest(modelId, sha256("rapport"), "ipfs://rapport") {
            return true;
        } catch {
            return false;
        }
    }
}

"""
Lecture du smart contract ModelRegistry (§5.3, §6.2).

Le backend n'écrit JAMAIS sur la chaîne et ne détient aucune clé privée :
toutes les écritures (registerDataset, registerModel, attest, deprecate)
sont signées côté client via MetaMask par la dApp. Ce module n'appelle que
des fonctions `view` (gratuites, sans wallet), plus la récupération et la
vérification des cards via leur cardURI.

Erreurs levées par les fonctions de lecture :
- NotFoundError : l'ID demandé n'existe pas (revert "unknown model" / "unknown dataset") ;
- ContractReadError : RPC injoignable, ABI absente ou réponse inattendue.
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from functools import lru_cache
from typing import Any, TypeVar

import requests
from web3 import Web3
from web3.exceptions import ContractLogicError, Web3Exception

from app.config import load_contract_abi, settings
from app.hashing import bytes32_to_hex, hex_to_bytes32, sha256_bytes

T = TypeVar("T")


class ContractReadError(Exception):
    """Lecture on-chain impossible (réseau, RPC, configuration)."""


class NotFoundError(Exception):
    """L'identifiant demandé n'existe pas dans le registre."""


class CardFetchError(Exception):
    pass


@lru_cache(maxsize=1)
def get_web3() -> Web3:
    w3 = Web3(Web3.HTTPProvider(settings.rpc_url, request_kwargs={"timeout": settings.http_fetch_timeout_seconds}))
    if not w3.is_connected():
        raise ContractReadError(f"Impossible de joindre le RPC {settings.rpc_url}")
    return w3


@lru_cache(maxsize=1)
def get_contract():
    w3 = get_web3()
    try:
        abi = load_contract_abi()
    except FileNotFoundError as exc:
        raise ContractReadError(str(exc)) from exc
    address = Web3.to_checksum_address(settings.contract_address)
    return w3.eth.contract(address=address, abi=abi)


def _read(call: Callable[[], T]) -> T:
    """Exécute une lecture on-chain en convertissant les erreurs web3 en erreurs du module."""
    try:
        return call()
    except (ContractReadError, NotFoundError):
        raise
    except ContractLogicError as exc:
        # Les seuls revert des fonctions view du contrat sont "unknown model" / "unknown dataset".
        raise NotFoundError(str(exc)) from exc
    except (Web3Exception, OSError, ValueError) as exc:  # OSError couvre les timeouts réseau
        raise ContractReadError(str(exc)) from exc


# --------------------------------------------------------------------------
# Lecture du contrat (fonctions view)
# --------------------------------------------------------------------------

def verify_model_id(weights_sha256_hex: str) -> int:
    """
    BF4/BF5 : appelle verifyModel(weightsHash). Retourne 0 si inconnu
    (convention du contrat), sinon l'identifiant on-chain du modèle.
    """
    weights_hash = hex_to_bytes32(weights_sha256_hex)
    return int(_read(lambda: get_contract().functions.verifyModel(weights_hash).call()))


def verify_dataset_id(data_sha256_hex: str) -> int:
    """Équivalent de verify_model_id pour les datasets, via le mapping public datasetIdByHash."""
    data_hash = hex_to_bytes32(data_sha256_hex)
    return int(_read(lambda: get_contract().functions.datasetIdByHash(data_hash).call()))


def get_model(model_id: int) -> dict[str, Any]:
    """BF6 : lit la fiche complète d'un modèle via getModel(modelId). NotFoundError si inconnu."""
    (
        weights_hash, card_hash, card_uri, name, version,
        dataset_id, parent_id, creator, timestamp, deprecated,
    ) = _read(lambda: get_contract().functions.getModel(model_id).call())
    return {
        "model_id": model_id,
        "weights_sha256": bytes32_to_hex(weights_hash),
        "card_sha256": bytes32_to_hex(card_hash),
        "card_uri": card_uri,
        "name": name,
        "version": version,
        "dataset_id": dataset_id,
        "parent_id": parent_id,
        "creator": creator,
        "timestamp": timestamp,
        "deprecated": deprecated,
    }


def get_dataset(dataset_id: int) -> dict[str, Any]:
    """Lit la fiche d'un dataset via getDataset(datasetId). NotFoundError si inconnu."""
    data_hash, card_hash, card_uri, name, creator, timestamp = _read(
        lambda: get_contract().functions.getDataset(dataset_id).call()
    )
    return {
        "dataset_id": dataset_id,
        "data_sha256": bytes32_to_hex(data_hash),
        "card_sha256": bytes32_to_hex(card_hash),
        "card_uri": card_uri,
        "name": name,
        "creator": creator,
        "timestamp": timestamp,
    }


def get_attestations(model_id: int) -> list[dict[str, Any]]:
    """UC3 : liste les attestations d'auditeurs pour un modèle. NotFoundError si inconnu."""
    results = _read(lambda: get_contract().functions.getAttestations(model_id).call())
    return [
        {
            "auditor": auditor,
            "report_sha256": bytes32_to_hex(report_hash),
            "report_uri": report_uri,
            "timestamp": timestamp,
        }
        for auditor, report_hash, report_uri, timestamp in results
    ]


def is_auditor(address: str) -> bool:
    """Vérifie le rôle AUDITOR_ROLE (AccessControl d'OpenZeppelin)."""
    contract = get_contract()
    role = _read(lambda: contract.functions.AUDITOR_ROLE().call())
    return bool(_read(lambda: contract.functions.hasRole(role, Web3.to_checksum_address(address)).call()))


# --------------------------------------------------------------------------
# Récupération et vérification des cards hébergées hors-chaîne
# --------------------------------------------------------------------------

def resolve_uri(uri: str) -> str:
    """Traduit une URI ipfs:// vers la gateway HTTP configurée ; laisse http(s) inchangé."""
    if uri.startswith("ipfs://"):
        return settings.ipfs_gateway.rstrip("/") + "/" + uri.removeprefix("ipfs://")
    return uri


def fetch_card_bytes(uri: str) -> bytes:
    url = resolve_uri(uri)
    if not url.startswith(("https://", "http://")):
        raise CardFetchError(f"URI de card non supportée : {uri}")
    try:
        resp = requests.get(url, timeout=settings.http_fetch_timeout_seconds)
        resp.raise_for_status()
    except requests.RequestException as exc:
        raise CardFetchError(f"Échec de récupération de la card à {url}: {exc}") from exc
    return resp.content


@dataclass
class VerificationResult:
    status: str  # "verified" | "not_verified" | "card_mismatch" | "card_unreachable"
    model: dict[str, Any] | None = None
    attestations: list[dict[str, Any]] | None = None
    detail: str = ""
    dataset: dict[str, Any] | None = None  # rempli par full_verify_dataset


def full_verify_model(weights_sha256_hex: str) -> VerificationResult:
    """
    Implémente l'algorithme de vérification complet (§5.4, UC2) :
    1. verifyModel(hash) -> id ou 0
    2. si trouvé, getModel(id) puis téléchargement de la card via cardURI
    3. comparaison SHA-256(card téléchargée) vs cardHash on-chain
    """
    model_id = verify_model_id(weights_sha256_hex)
    if model_id == 0:
        return VerificationResult(status="not_verified", detail="Hash des poids absent du registre.")

    model = get_model(model_id)
    attestations = get_attestations(model_id)

    try:
        card_bytes = fetch_card_bytes(model["card_uri"])
    except CardFetchError as exc:
        return VerificationResult(
            status="card_unreachable", model=model, attestations=attestations, detail=str(exc)
        )

    if sha256_bytes(card_bytes) != model["card_sha256"].lower():
        return VerificationResult(
            status="card_mismatch",
            model=model,
            attestations=attestations,
            detail="La model card téléchargée ne correspond pas au cardHash enregistré on-chain.",
        )

    detail = "Poids et model card authentiques, inchangés et datés."
    if model["deprecated"]:
        detail += " Attention : le créateur a déprécié ce modèle."
    return VerificationResult(status="verified", model=model, attestations=attestations, detail=detail)


def full_verify_dataset(data_sha256_hex: str) -> VerificationResult:
    """
    Même algorithme que full_verify_model, pour un fichier de données :
    1. datasetIdByHash(hash) -> id ou 0
    2. si trouvé, getDataset(id) puis téléchargement de la dataset card via cardURI
    3. comparaison SHA-256(card téléchargée) vs cardHash on-chain
    """
    dataset_id = verify_dataset_id(data_sha256_hex)
    if dataset_id == 0:
        return VerificationResult(status="not_verified", detail="Hash des données absent du registre.")

    dataset = get_dataset(dataset_id)

    try:
        card_bytes = fetch_card_bytes(dataset["card_uri"])
    except CardFetchError as exc:
        return VerificationResult(status="card_unreachable", dataset=dataset, detail=str(exc))

    if sha256_bytes(card_bytes) != dataset["card_sha256"].lower():
        return VerificationResult(
            status="card_mismatch",
            dataset=dataset,
            detail="La dataset card téléchargée ne correspond pas au cardHash enregistré on-chain.",
        )

    return VerificationResult(
        status="verified", dataset=dataset, detail="Données et dataset card authentiques, inchangées et datées."
    )

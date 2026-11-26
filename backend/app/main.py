"""
API FastAPI du backend VerifiableModelCards.

Couvre, côté backend :
- BF3/5 : validation des cards contre leur schéma JSON et vérification de
  leur empreinte (la dApp calcule les hashes des POIDS dans le navigateur ;
  le backend ne reçoit jamais les poids, seulement les cards).
- BF4/BF5/BF6 : vérification d'un modèle via son hash (lecture seule,
  gratuite, sans wallet) et récupération de sa fiche complète.
- BF9/BF12 : recherche et historique via l'index local (app/indexer.py).

Aucune route n'écrit sur la blockchain : toutes les écritures passent par
MetaMask côté dApp, conformément à la section 6 du cahier des charges.
"""
from __future__ import annotations

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.api_models import CardValidationResponse, ErrorResponse, SyncResponse, VerificationResponse
from app.blockchain import ContractReadError, full_verify_model, get_attestations, get_dataset, get_model
from app.hashing import hex_to_bytes32
from app.indexer import history, search_datasets, search_models, sync_index
from app.validation import CardCheckResult, validate_card_bytes

app = FastAPI(
    title="VerifiableModelCards — Backend",
    description="Validation des cards, lecture du registre on-chain et index de recherche.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # à restreindre à l'URL de la dApp en production
    allow_methods=["*"],
    allow_headers=["*"],
)


def _to_response(result: CardCheckResult) -> CardValidationResponse:
    return CardValidationResponse(
        card_type=result.card_type, valid=result.valid, computed_sha256=result.computed_sha256, errors=result.errors
    )


@app.get("/health", tags=["meta"])
def health() -> dict[str, str]:
    return {"status": "ok"}


# --------------------------------------------------------------------------
# BF3 / validation des cards (section 5.2 et 6.1 point 2)
# --------------------------------------------------------------------------

@app.post("/cards/model/validate", response_model=CardValidationResponse, tags=["cards"])
async def validate_model_card_endpoint(file: UploadFile = File(...)) -> CardValidationResponse:
    raw = await file.read()
    return _to_response(validate_card_bytes(raw, "model"))


@app.post("/cards/dataset/validate", response_model=CardValidationResponse, tags=["cards"])
async def validate_dataset_card_endpoint(file: UploadFile = File(...)) -> CardValidationResponse:
    raw = await file.read()
    return _to_response(validate_card_bytes(raw, "dataset"))


# --------------------------------------------------------------------------
# BF4 / BF5 / BF6 : vérification (lecture on-chain, §5.4, UC2)
# --------------------------------------------------------------------------

@app.get(
    "/verify/{weights_sha256}",
    response_model=VerificationResponse,
    responses={400: {"model": ErrorResponse}, 502: {"model": ErrorResponse}},
    tags=["verification"],
)
def verify_model_endpoint(weights_sha256: str) -> VerificationResponse:
    """
    weights_sha256 : hash hex (64 caractères, avec ou sans préfixe 0x)
    calculé LOCALEMENT par le client sur le fichier téléchargé (BF3).
    """
    try:
        hex_to_bytes32(weights_sha256)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        result = full_verify_model(weights_sha256)
    except ContractReadError as exc:
        raise HTTPException(status_code=502, detail=f"Lecture blockchain impossible: {exc}") from exc

    return VerificationResponse(
        status=result.status, model=result.model, attestations=result.attestations, detail=result.detail
    )


@app.get("/models/{model_id}", tags=["verification"])
def get_model_endpoint(model_id: int) -> dict:
    try:
        model = get_model(model_id)
    except Exception as exc:  # noqa: BLE001 - erreurs web3 variées remontées telles quelles
        raise HTTPException(status_code=404, detail=f"Modèle introuvable: {exc}") from exc
    model["attestations"] = get_attestations(model_id)
    return model


@app.get("/datasets/{dataset_id}", tags=["verification"])
def get_dataset_endpoint(dataset_id: int) -> dict:
    try:
        return get_dataset(dataset_id)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=404, detail=f"Dataset introuvable: {exc}") from exc


# --------------------------------------------------------------------------
# BF9 / BF12 : recherche et historique (index local)
# --------------------------------------------------------------------------

@app.get("/search/models", tags=["search"])
def search_models_endpoint(q: str = Query(..., min_length=1)) -> list[dict]:
    return search_models(q)


@app.get("/search/datasets", tags=["search"])
def search_datasets_endpoint(q: str = Query(..., min_length=1)) -> list[dict]:
    return search_datasets(q)


@app.get("/history", tags=["search"])
def history_endpoint(limit: int = 50) -> list[dict]:
    return history(limit)


@app.post("/index/sync", response_model=SyncResponse, tags=["search"])
def sync_index_endpoint() -> SyncResponse:
    """À appeler périodiquement (cron) ou manuellement pour rafraîchir l'index local."""
    try:
        result = sync_index()
    except ContractReadError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return SyncResponse(**result)

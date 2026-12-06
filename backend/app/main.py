"""
API FastAPI du backend VerifiableModelCards.

Couvre, côté backend :
- génération et validation des cards contre leur schéma JSON (la dApp calcule
  les hashes des fichiers dans le navigateur ; le backend ne reçoit jamais les
  poids ni les données, seulement les champs des cards) ;
- vérification d'un modèle via son hash et lecture des fiches (lecture seule,
  gratuite, sans wallet) ;
- recherche et historique via l'index local des événements (app/indexer.py).

Aucune route n'écrit sur la blockchain : toutes les écritures passent par
MetaMask côté dApp.

Codes d'erreur communs : 400 hash mal formé, 404 ID inconnu, 422 card invalide
({detail, issues: [{field, message}]}), 502 blockchain injoignable.
"""
from __future__ import annotations

from typing import Any

from fastapi import Body, FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api_models import (
    CardValidationResponse,
    DatasetSummary,
    ErrorResponse,
    GeneratedCardResponse,
    ModelSummary,
    SyncResponse,
    ValidationErrorResponse,
    VerificationResponse,
)
from app.blockchain import (
    ContractReadError,
    NotFoundError,
    full_verify_model,
    get_attestations,
    get_dataset,
    get_model,
)
from app.hashing import hex_to_bytes32
from app.indexer import history, refresh_index, search_datasets, search_models, sync_index
from app.validation import CardCheckResult, CardType, CardValidationError, generate_card, validate_card_bytes

app = FastAPI(
    title="VerifiableModelCards — Backend",
    description="Génération et validation des cards, lecture du registre on-chain et index de recherche.",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # à restreindre à l'URL de la dApp en production
    allow_methods=["*"],
    allow_headers=["*"],
)

ERRORS = {
    400: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    422: {"model": ValidationErrorResponse},
    502: {"model": ErrorResponse},
}


# --------------------------------------------------------------------------
# Gestion des erreurs
# --------------------------------------------------------------------------

@app.exception_handler(NotFoundError)
async def _not_found(_: Request, exc: NotFoundError) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": "Identifiant inconnu dans le registre."})


@app.exception_handler(ContractReadError)
async def _chain_unreachable(_: Request, exc: ContractReadError) -> JSONResponse:
    return JSONResponse(status_code=502, content={"detail": f"Lecture blockchain impossible : {exc}"})


@app.exception_handler(CardValidationError)
async def _invalid_card(_: Request, exc: CardValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "detail": "La card ne respecte pas le schéma attendu.",
            "issues": [{"field": i.field, "message": i.message} for i in exc.issues],
        },
    )


@app.exception_handler(RequestValidationError)
async def _invalid_request(_: Request, exc: RequestValidationError) -> JSONResponse:
    """Même format 422 que les cards invalides, pour une gestion d'erreur unique côté dApp."""
    issues = [
        {"field": ".".join(str(p) for p in err["loc"] if p not in ("body", "query", "path")) or "<requête>",
         "message": err["msg"]}
        for err in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": "Requête invalide.", "issues": issues})


def _check_hash(value: str) -> None:
    try:
        hex_to_bytes32(value)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/health", tags=["meta"])
def health() -> dict[str, str]:
    return {"status": "ok"}


# --------------------------------------------------------------------------
# Cards : génération (formulaire de la dApp) et validation (fichier existant)
# --------------------------------------------------------------------------

def _generated(fields: dict[str, Any], card_type: CardType) -> GeneratedCardResponse:
    result = generate_card(fields, card_type)
    return GeneratedCardResponse(card=result.card, json_text=result.json, sha256=result.sha256)


@app.post(
    "/cards/dataset/generate", response_model=GeneratedCardResponse, response_model_by_alias=True,
    responses=ERRORS, tags=["cards"],
)
def generate_dataset_card(fields: dict[str, Any] = Body(...)) -> GeneratedCardResponse:
    """
    Champs de backend/schemas/dataset_card.schema.json, sauf `schema_version` (ajouté ici).
    Renvoie le texte JSON exact à publier et son SHA-256 (cardHash).
    """
    return _generated(fields, "dataset")


@app.post(
    "/cards/model/generate", response_model=GeneratedCardResponse, response_model_by_alias=True,
    responses=ERRORS, tags=["cards"],
)
def generate_model_card(fields: dict[str, Any] = Body(...)) -> GeneratedCardResponse:
    """
    Champs de backend/schemas/model_card.schema.json, sauf `schema_version` (ajouté ici).
    Renvoie le texte JSON exact à publier et son SHA-256 (cardHash).
    """
    return _generated(fields, "model")


def _to_response(result: CardCheckResult) -> CardValidationResponse:
    return CardValidationResponse(
        card_type=result.card_type, valid=result.valid, computed_sha256=result.computed_sha256, errors=result.errors
    )


@app.post("/cards/model/validate", response_model=CardValidationResponse, tags=["cards"])
async def validate_model_card_endpoint(file: UploadFile = File(...)) -> CardValidationResponse:
    return _to_response(validate_card_bytes(await file.read(), "model"))


@app.post("/cards/dataset/validate", response_model=CardValidationResponse, tags=["cards"])
async def validate_dataset_card_endpoint(file: UploadFile = File(...)) -> CardValidationResponse:
    return _to_response(validate_card_bytes(await file.read(), "dataset"))


# --------------------------------------------------------------------------
# Vérification et fiches (lecture on-chain)
# --------------------------------------------------------------------------

@app.get("/verify/{weights_sha256}", response_model=VerificationResponse, responses=ERRORS, tags=["verification"])
def verify_model_endpoint(weights_sha256: str) -> VerificationResponse:
    """
    weights_sha256 : hash "0x" + 64 hex, calculé LOCALEMENT par le client sur le
    fichier téléchargé. Le fichier lui-même n'est jamais envoyé au serveur.
    """
    _check_hash(weights_sha256)
    result = full_verify_model(weights_sha256)
    return VerificationResponse(
        status=result.status, model=result.model, attestations=result.attestations, detail=result.detail
    )


@app.get("/models/{model_id}", responses=ERRORS, tags=["verification"])
def get_model_endpoint(model_id: int) -> dict:
    model = get_model(model_id)
    model["attestations"] = get_attestations(model_id)
    return model


@app.get("/datasets/{dataset_id}", responses=ERRORS, tags=["verification"])
def get_dataset_endpoint(dataset_id: int) -> dict:
    return get_dataset(dataset_id)


# --------------------------------------------------------------------------
# Recherche et historique (index local, rafraîchi automatiquement)
# --------------------------------------------------------------------------

@app.get("/models", response_model=list[ModelSummary], tags=["search"])
def list_models_endpoint(search: str = Query("", description="Nom, version ou début de hash. Vide = tous.")):
    refresh_index()
    return search_models(search)


@app.get("/datasets", response_model=list[DatasetSummary], tags=["search"])
def list_datasets_endpoint(search: str = Query("", description="Nom ou début de hash. Vide = tous.")):
    refresh_index()
    return search_datasets(search)


@app.get("/history", tags=["search"])
def history_endpoint(limit: int = Query(50, ge=1, le=500)) -> list[dict]:
    refresh_index()
    return history(limit)


@app.post("/index/sync", response_model=SyncResponse, responses=ERRORS, tags=["search"])
def sync_index_endpoint() -> SyncResponse:
    """Force une synchronisation de l'index (sinon faite automatiquement avant chaque recherche)."""
    return SyncResponse(**sync_index())

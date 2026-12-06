from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class CardValidationResponse(BaseModel):
    card_type: Literal["model", "dataset"]
    valid: bool
    computed_sha256: str = Field(description="SHA-256 (0x + 64 hex) calculé sur les octets exacts reçus.")
    errors: list[str] = Field(default_factory=list)


class GeneratedCardResponse(BaseModel):
    card: dict[str, Any] = Field(description="Card validée contre son schéma.")
    json_text: str = Field(
        alias="json",
        description="Texte JSON exact à publier. Son SHA-256 (octets UTF-8) est le cardHash à enregistrer.",
    )
    sha256: str = Field(description="SHA-256 de `json`, au format 0x + 64 hex : le cardHash.")

    model_config = {"populate_by_name": True}


class ValidationIssue(BaseModel):
    field: str = Field(description='Chemin du champ, ex : "model.weights_sha256".')
    message: str


class ValidationErrorResponse(BaseModel):
    detail: str
    issues: list[ValidationIssue]


class VerificationResponse(BaseModel):
    status: Literal["verified", "not_verified", "card_mismatch", "card_unreachable"]
    model: dict[str, Any] | None = None
    attestations: list[dict[str, Any]] | None = None
    detail: str = ""


class ModelSummary(BaseModel):
    model_config = {"protected_namespaces": ()}  # autorise le champ model_id

    model_id: int
    name: str
    version: str
    creator: str
    dataset_id: int
    weights_sha256: str
    deprecated: bool


class DatasetSummary(BaseModel):
    dataset_id: int
    name: str
    creator: str
    data_sha256: str


class SyncResponse(BaseModel):
    from_block: int
    to_block: int
    new_events: int


class ErrorResponse(BaseModel):
    detail: str

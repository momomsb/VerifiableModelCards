from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class CardValidationResponse(BaseModel):
    card_type: Literal["model", "dataset"]
    valid: bool
    computed_sha256: str = Field(description="SHA-256 calculé sur les octets exacts reçus.")
    errors: list[str] = Field(default_factory=list)


class VerificationResponse(BaseModel):
    status: Literal["verified", "not_verified", "card_mismatch", "card_unreachable"]
    model: dict[str, Any] | None = None
    attestations: list[dict[str, Any]] | None = None
    detail: str = ""


class SyncResponse(BaseModel):
    from_block: int
    to_block: int
    new_events: int


class ErrorResponse(BaseModel):
    detail: str

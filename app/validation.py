"""
Validation des model cards / dataset cards contre leur schéma JSON (§5.2).

"Les cards sont des fichiers JSON qui suivent un schéma fixe, validé par le
backend avant l'enregistrement." Le hash d'une card est calculé sur les
octets exacts du fichier publié : valider ne modifie jamais le JSON reçu.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

import jsonschema

from app.config import settings
from app.hashing import sha256_bytes

CardType = Literal["model", "dataset"]


class CardValidationError(Exception):
    """Levée quand une card ne respecte pas son schéma."""

    def __init__(self, errors: list[str]):
        self.errors = errors
        super().__init__("; ".join(errors))


@dataclass
class CardCheckResult:
    card_type: CardType
    valid: bool
    computed_sha256: str
    errors: list[str] = field(default_factory=list)


@lru_cache(maxsize=2)
def _load_schema(card_type: CardType) -> dict:
    path = (
        settings.model_card_schema_path
        if card_type == "model"
        else settings.dataset_card_schema_path
    )
    with Path(path).open("r", encoding="utf-8") as f:
        return json.load(f)


def validate_card_dict(card: dict[str, Any], card_type: CardType) -> list[str]:
    """Valide un dict déjà parsé contre le schéma. Retourne la liste des erreurs (vide = OK)."""
    schema = _load_schema(card_type)
    validator = jsonschema.Draft7Validator(schema)
    errors = []
    for err in sorted(validator.iter_errors(card), key=lambda e: list(e.path)):
        location = ".".join(str(p) for p in err.path) or "<racine>"
        errors.append(f"{location}: {err.message}")
    return errors


def validate_card_bytes(raw: bytes, card_type: CardType) -> CardCheckResult:
    """
    Valide le contenu brut d'une card (tel que publié/téléchargé).

    Le hash est calculé AVANT tout parsing JSON, sur les octets exacts, pour
    rester cohérent avec la règle "un simple reformatage du JSON change le
    hash" (§5.2).
    """
    computed = sha256_bytes(raw)
    try:
        card = json.loads(raw.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        return CardCheckResult(
            card_type=card_type, valid=False, computed_sha256=computed, errors=[f"JSON invalide: {exc}"]
        )
    errors = validate_card_dict(card, card_type)
    return CardCheckResult(card_type=card_type, valid=not errors, computed_sha256=computed, errors=errors)


def validate_card_file(path: str | Path, card_type: CardType) -> CardCheckResult:
    with Path(path).open("rb") as f:
        return validate_card_bytes(f.read(), card_type)

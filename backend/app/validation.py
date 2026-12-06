"""
Validation et génération des model cards / dataset cards (§5.2).

"Les cards sont des fichiers JSON qui suivent un schéma fixe, validé par le
backend avant l'enregistrement." Le hash d'une card est calculé sur les
octets exacts du fichier publié : valider ne modifie jamais le JSON reçu.

Deux usages :
- validate_card_bytes : contrôle une card déjà écrite (fichier, card téléchargée) ;
- generate_card : construit une card à partir des champs d'un formulaire et renvoie
  le texte JSON exact à publier, avec son SHA-256 (= cardHash à enregistrer on-chain).
"""
from __future__ import annotations

import json
from collections.abc import Iterator
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

import jsonschema

from app.config import settings
from app.hashing import sha256_bytes

CardType = Literal["model", "dataset"]

#: Version du schéma écrite dans chaque card générée.
CARD_SCHEMA_VERSION = "1.0"


@dataclass
class CardIssue:
    """Erreur de validation rattachée à un champ (chemin pointé, ex : "model.weights_sha256")."""

    field: str
    message: str


@dataclass
class CardCheckResult:
    card_type: CardType
    valid: bool
    computed_sha256: str
    errors: list[str] = field(default_factory=list)


@dataclass
class GeneratedCard:
    card: dict[str, Any]
    #: Texte JSON exact à publier : c'est sur ses octets UTF-8 que porte `sha256`.
    json: str
    sha256: str


class CardValidationError(Exception):
    """Levée quand les champs fournis ne permettent pas de générer une card valide."""

    def __init__(self, issues: list[CardIssue]):
        self.issues = issues
        super().__init__("; ".join(f"{i.field}: {i.message}" for i in issues))


@lru_cache(maxsize=2)
def _load_schema(card_type: CardType) -> dict:
    path = (
        settings.model_card_schema_path
        if card_type == "model"
        else settings.dataset_card_schema_path
    )
    with Path(path).open("r", encoding="utf-8") as f:
        return json.load(f)


# --------------------------------------------------------------------------
# Validation
# --------------------------------------------------------------------------

def _message(err: jsonschema.ValidationError) -> tuple[str, str]:
    """Traduit une erreur jsonschema en (champ, message en français)."""
    path = [str(p) for p in err.path]
    v, expected = err.validator, err.validator_value
    if v == "required":
        missing = err.message.split("'")[1]
        return ".".join([*path, missing]), "Champ obligatoire."
    name = ".".join(path) or "<racine>"
    if v == "additionalProperties":
        extra = sorted(set(err.instance) - set(err.schema.get("properties", {})))
        return name, f"Champ(s) inconnu(s) : {', '.join(extra)}."
    if v == "pattern" and name.endswith("sha256"):
        return name, 'Hash SHA-256 attendu : "0x" + 64 caractères hexadécimaux minuscules.'
    if v == "pattern" and name == "name":
        return name, "Lettres, chiffres, « . », « _ » et « - » uniquement, sans espace (ex : iris-classifier)."
    if v == "pattern" and name == "version":
        return name, "Version au format X.Y.Z (ex : 1.0.0)."
    messages = {
        "pattern": f"Format invalide (attendu : {expected}).",
        "type": f"Type attendu : {expected}.",
        "minLength": "Ne doit pas être vide.",
        "maxLength": f"Trop long ({expected} caractères maximum).",
        "minItems": f"Au moins {expected} élément(s) attendu(s).",
        "minimum": f"Doit être supérieur ou égal à {expected}.",
    }
    return name, messages.get(v, err.message)


def card_issues(card: Any, card_type: CardType) -> list[CardIssue]:
    """Valide une card déjà parsée contre son schéma. Liste vide = card valide."""
    validator = jsonschema.Draft7Validator(_load_schema(card_type))
    errors = sorted(validator.iter_errors(card), key=lambda e: [str(p) for p in e.path])
    return [CardIssue(*_message(err)) for err in errors]


def validate_card_dict(card: dict[str, Any], card_type: CardType) -> list[str]:
    """Comme card_issues, au format texte "champ: message"."""
    return [f"{i.field}: {i.message}" for i in card_issues(card, card_type)]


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


# --------------------------------------------------------------------------
# Génération
# --------------------------------------------------------------------------

def _clean(value: Any) -> Any:
    """Supprime les espaces autour des textes et retire les champs vides (None, "")."""
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, dict):
        cleaned = {k: _clean(v) for k, v in value.items()}
        return {k: v for k, v in cleaned.items() if v is not None and v != ""}
    if isinstance(value, list):
        return [_clean(v) for v in value]
    return value


def _ordered(value: Any, schema: dict) -> Any:
    """Range les clés dans l'ordre du schéma, pour un texte JSON stable et lisible."""
    if isinstance(value, dict):
        props = schema.get("properties", {})
        keys = [k for k in props if k in value] + [k for k in value if k not in props]
        return {k: _ordered(value[k], props.get(k, {})) for k in keys}
    if isinstance(value, list):
        return [_ordered(v, schema.get("items", {})) for v in value]
    return value


def generate_card(fields: dict[str, Any], card_type: CardType) -> GeneratedCard:
    """
    Construit une card à partir des champs saisis (sans `schema_version`, ajouté ici),
    la valide et renvoie le texte JSON exact à publier. CardValidationError si invalide.
    """
    schema = _load_schema(card_type)
    card = _clean({**fields, "schema_version": CARD_SCHEMA_VERSION})
    issues = card_issues(card, card_type)
    if issues:
        raise CardValidationError(issues)
    card = _ordered(card, schema)
    text = json.dumps(card, indent=2, ensure_ascii=False)
    return GeneratedCard(card=card, json=text, sha256=sha256_bytes(text.encode("utf-8")))

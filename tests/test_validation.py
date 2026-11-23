"""
Tests qui ne nécessitent ni RPC ni réseau : hashing + validation des cards
contre leur schéma JSON. À lancer avec `pytest` depuis la racine du projet.
"""
import json
from pathlib import Path

from app.hashing import sha256_bytes, sha256_file
from app.validation import validate_card_bytes

ROOT = Path(__file__).resolve().parent.parent
EXAMPLES = ROOT / "examples"


def test_model_card_example_is_valid():
    raw = (EXAMPLES / "model_card.example.json").read_bytes()
    result = validate_card_bytes(raw, "model")
    print(result.valid, result.errors)
    assert result.valid, result.errors


def test_dataset_card_example_is_valid():
    raw = (EXAMPLES / "dataset_card.example.json").read_bytes()
    result = validate_card_bytes(raw, "dataset")
    print(result.valid, result.errors)
    assert result.valid, result.errors


def test_missing_required_field_is_rejected():
    card = json.loads((EXAMPLES / "model_card.example.json").read_text())
    del card["license"]
    raw = json.dumps(card).encode("utf-8")
    result = validate_card_bytes(raw, "model")
    print(result.valid, result.errors)
    assert not result.valid
    assert any("license" in e for e in result.errors)


def test_invalid_hash_format_is_rejected():
    card = json.loads((EXAMPLES / "model_card.example.json").read_text())
    card["model"]["weights_sha256"] = "not-a-valid-hash"
    raw = json.dumps(card).encode("utf-8")
    result = validate_card_bytes(raw, "model")
    print(result.valid, result.errors)
    assert not result.valid


def test_one_byte_change_changes_the_hash():
    """Illustre §5.2 : 'la modification d'un seul octet change complètement le hash'."""
    raw = (EXAMPLES / "model_card.example.json").read_bytes()
    original_hash = sha256_bytes(raw)
    mutated = bytearray(raw)
    mutated[0] = mutated[0] ^ 0x01
    mutated_hash = sha256_bytes(bytes(mutated))
    assert original_hash != mutated_hash


def test_sha256_file_matches_sha256_bytes(tmp_path):
    content = b'{"a": 1}'
    p = tmp_path / "x.json"
    p.write_bytes(content)
    assert sha256_file(p) == sha256_bytes(content)

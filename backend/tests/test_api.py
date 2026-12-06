"""
Tests de l'API FastAPI et de la logique de vérification, sans réseau :
les lectures blockchain sont remplacées par des fonctions factices (monkeypatch)
et l'index de recherche utilise une base SQLite temporaire.
"""
import hashlib
import importlib.util
import json
import sqlite3
from pathlib import Path

import pytest
from click.testing import CliRunner
from fastapi.testclient import TestClient
from web3.exceptions import ContractLogicError

import app.blockchain as blockchain
import app.indexer as indexer
import app.main as main
from app.blockchain import ContractReadError, NotFoundError, VerificationResult
from app.config import settings

client = TestClient(main.app)

H1 = "0x" + "a1" * 32
H2 = "0x" + "b2" * 32

DATASET_FIELDS = {
    "name": "iris-dataset",
    "source": "https://archive.ics.uci.edu/dataset/53/iris",
    "collection_method": "Mesures manuelles publiées par R.A. Fisher (1936)",
    "size": "150 lignes, 4 features",
    "license": "CC0",
    "preprocessing": "",
    "data_sha256": H1,
}

MODEL_FIELDS = {
    "name": "iris-classifier",
    "version": "1.0.0",
    "intended_use": "Classification pédagogique des espèces d'iris",
    "model": {"type": "RandomForestClassifier", "framework": "scikit-learn",
              "weights_file": "model.pkl", "weights_sha256": H2},
    "training_data": {"dataset_sha256": H1},
    "metrics": [{"name": "accuracy", "value": 0.95}],
    "license": "MIT",
}


def sha256_text(text: str) -> str:
    return "0x" + hashlib.sha256(text.encode("utf-8")).hexdigest()


# --------------------------------------------------------------------------
# Génération de cards
# --------------------------------------------------------------------------

def test_generate_dataset_card_returns_exact_json_and_its_hash():
    r = client.post("/cards/dataset/generate", json={**DATASET_FIELDS, "name": "  iris-dataset  "})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["sha256"] == sha256_text(body["json"])
    assert json.loads(body["json"]) == body["card"]
    card = body["card"]
    assert list(card)[0] == "schema_version" and card["schema_version"] == "1.0"
    assert card["name"] == "iris-dataset"       # espaces retirés
    assert "preprocessing" not in card          # champ optionnel vide retiré


def test_generated_card_passes_the_validate_endpoint_with_same_hash():
    body = client.post("/cards/model/generate", json=MODEL_FIELDS).json()
    r = client.post("/cards/model/validate", files={"file": ("card.json", body["json"].encode("utf-8"))})
    assert r.json()["valid"] is True
    assert r.json()["computed_sha256"] == body["sha256"]


def test_model_card_dataset_id_is_optional():
    r = client.post("/cards/model/generate", json=MODEL_FIELDS)
    assert r.status_code == 200, r.text
    assert "dataset_id" not in r.json()["card"]["training_data"]


def test_invalid_card_returns_422_with_issues_per_field():
    fields = json.loads(json.dumps(MODEL_FIELDS))
    del fields["license"]
    fields["model"]["weights_sha256"] = "a1" * 32  # sans 0x : refusé
    r = client.post("/cards/model/generate", json=fields)
    assert r.status_code == 422
    issues = {i["field"]: i["message"] for i in r.json()["issues"]}
    assert issues["license"] == "Champ obligatoire."
    assert "0x" in issues["model.weights_sha256"]


def test_name_and_version_messages_are_readable():
    r = client.post("/cards/model/generate", json={**MODEL_FIELDS, "name": "iris classifier", "version": "v1"})
    issues = {i["field"]: i["message"] for i in r.json()["issues"]}
    assert "sans espace" in issues["name"]
    assert "X.Y.Z" in issues["version"]


def test_unknown_field_is_rejected():
    r = client.post("/cards/dataset/generate", json={**DATASET_FIELDS, "description": "x"})
    assert r.status_code == 422
    assert "description" in r.json()["issues"][0]["message"]


def test_non_object_body_uses_same_422_format():
    r = client.post("/cards/dataset/generate", json=["pas", "un", "objet"])
    assert r.status_code == 422
    assert r.json()["issues"]


# --------------------------------------------------------------------------
# Vérification et fiches
# --------------------------------------------------------------------------

def test_verify_rejects_malformed_hash():
    assert client.get("/verify/abc").status_code == 400


def test_verify_returns_not_verified(monkeypatch):
    monkeypatch.setattr(main, "full_verify_model", lambda h: VerificationResult(status="not_verified"))
    assert client.get(f"/verify/{H1}").json()["status"] == "not_verified"


def test_unknown_model_returns_404(monkeypatch):
    def raise_not_found(_):
        raise NotFoundError("unknown model")
    monkeypatch.setattr(main, "get_model", raise_not_found)
    assert client.get("/models/99").status_code == 404


def test_rpc_failure_returns_502(monkeypatch):
    def raise_rpc(_):
        raise ContractReadError("RPC injoignable")
    monkeypatch.setattr(main, "get_dataset", raise_rpc)
    r = client.get("/datasets/1")
    assert r.status_code == 502
    assert "RPC injoignable" in r.json()["detail"]


def test_contract_revert_becomes_not_found():
    def revert():
        raise ContractLogicError("execution reverted: unknown dataset")
    with pytest.raises(NotFoundError):
        blockchain._read(revert)


# --------------------------------------------------------------------------
# Algorithme de vérification complet (démo : points 2, 4 et 6)
# --------------------------------------------------------------------------

CARD = b'{"name": "iris-classifier"}'


@pytest.fixture
def registered_model(monkeypatch):
    model = {"model_id": 1, "card_uri": "https://example.org/card.json",
             "card_sha256": "0x" + hashlib.sha256(CARD).hexdigest(), "deprecated": False}
    monkeypatch.setattr(blockchain, "verify_model_id", lambda h: 1 if h == H2 else 0)
    monkeypatch.setattr(blockchain, "get_model", lambda i: dict(model))
    monkeypatch.setattr(blockchain, "get_attestations", lambda i: [])
    monkeypatch.setattr(blockchain, "fetch_card_bytes", lambda uri: CARD)
    return model


def test_full_verify_verified(registered_model):
    assert blockchain.full_verify_model(H2).status == "verified"


def test_full_verify_unknown_hash(registered_model):
    assert blockchain.full_verify_model(H1).status == "not_verified"


def test_full_verify_detects_modified_card(registered_model, monkeypatch):
    monkeypatch.setattr(blockchain, "fetch_card_bytes", lambda uri: CARD + b" ")
    assert blockchain.full_verify_model(H2).status == "card_mismatch"


def test_full_verify_warns_when_deprecated(registered_model, monkeypatch):
    monkeypatch.setattr(blockchain, "get_model", lambda i: {**registered_model, "deprecated": True})
    result = blockchain.full_verify_model(H2)
    assert result.status == "verified"
    assert "déprécié" in result.detail


@pytest.fixture
def registered_dataset(monkeypatch):
    dataset = {"dataset_id": 1, "name": "iris-dataset", "creator": "0xabc", "timestamp": 1_765_033_884,
               "card_uri": "https://example.org/dataset-card.json",
               "card_sha256": "0x" + hashlib.sha256(CARD).hexdigest()}
    monkeypatch.setattr(blockchain, "verify_dataset_id", lambda h: 1 if h == H1 else 0)
    monkeypatch.setattr(blockchain, "get_dataset", lambda i: dict(dataset))
    monkeypatch.setattr(blockchain, "fetch_card_bytes", lambda uri: CARD)
    return dataset


def test_full_verify_dataset_verified(registered_dataset):
    result = blockchain.full_verify_dataset(H1)
    assert result.status == "verified"
    assert result.dataset["dataset_id"] == 1
    assert result.model is None


def test_full_verify_dataset_unknown_hash(registered_dataset):
    assert blockchain.full_verify_dataset(H2).status == "not_verified"


def test_full_verify_dataset_detects_modified_card(registered_dataset, monkeypatch):
    monkeypatch.setattr(blockchain, "fetch_card_bytes", lambda uri: CARD + b" ")
    assert blockchain.full_verify_dataset(H1).status == "card_mismatch"


def test_full_verify_dataset_card_unreachable(registered_dataset, monkeypatch):
    def unreachable(uri):
        raise blockchain.CardFetchError("404")
    monkeypatch.setattr(blockchain, "fetch_card_bytes", unreachable)
    assert blockchain.full_verify_dataset(H1).status == "card_unreachable"


# --------------------------------------------------------------------------
# CLI `vmc verify` : modèles et datasets reconnus automatiquement
# --------------------------------------------------------------------------

def _load_cli():
    spec = importlib.util.spec_from_file_location("vmc", Path(__file__).resolve().parent.parent / "cli" / "vmc.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture
def cli_with_registry(monkeypatch, tmp_path):
    """CLI dont la blockchain est simulée : `model.pkl` est un modèle, `data.csv` un dataset."""
    vmc = _load_cli()
    files = {name: tmp_path / name for name in ("model.pkl", "data.csv", "other.bin")}
    for name, path in files.items():
        path.write_bytes(name.encode())
    model_hash = "0x" + hashlib.sha256(b"model.pkl").hexdigest()
    data_hash = "0x" + hashlib.sha256(b"data.csv").hexdigest()
    model = {"model_id": 1, "name": "iris-classifier", "version": "1.0.0", "creator": "0xabc",
             "timestamp": 1_765_033_884, "dataset_id": 1, "parent_id": 0, "deprecated": False}
    dataset = {"dataset_id": 1, "name": "iris-dataset", "creator": "0xabc", "timestamp": 1_765_033_884}
    monkeypatch.setattr(vmc, "full_verify_model", lambda h: VerificationResult(
        status="verified", model=model, attestations=[]) if h == model_hash else VerificationResult(status="not_verified"))
    monkeypatch.setattr(vmc, "full_verify_dataset", lambda h: VerificationResult(
        status="verified", dataset=dataset) if h == data_hash else VerificationResult(status="not_verified"))
    return vmc, files


def test_cli_verifies_a_model(cli_with_registry):
    vmc, files = cli_with_registry
    result = CliRunner().invoke(vmc.cli, ["verify", str(files["model.pkl"])])
    assert result.exit_code == 0
    assert "VÉRIFIÉ (modèle)" in result.output
    assert "iris-classifier v1.0.0" in result.output


def test_cli_verifies_a_dataset(cli_with_registry):
    vmc, files = cli_with_registry
    result = CliRunner().invoke(vmc.cli, ["verify", str(files["data.csv"])])
    assert result.exit_code == 0
    assert "VÉRIFIÉ (dataset)" in result.output
    assert "iris-dataset" in result.output
    assert "2025-12-06 15:11:24 UTC" in result.output


def test_cli_unknown_file_exits_with_error(cli_with_registry):
    vmc, files = cli_with_registry
    result = CliRunner().invoke(vmc.cli, ["verify", str(files["other.bin"])])
    assert result.exit_code == 1
    assert "NON VÉRIFIÉ" in result.output


# --------------------------------------------------------------------------
# Recherche (index local)
# --------------------------------------------------------------------------

@pytest.fixture
def index_db(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "index_db_path", str(tmp_path / "index.sqlite3"))
    monkeypatch.setattr(main, "refresh_index", lambda: None)
    with indexer._connect() as conn:
        conn.executemany(
            "INSERT INTO models (model_id, name, version, creator, dataset_id, weights_hash, block_number) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            [(1, "iris-classifier", "1.0.0", "0xabc", 1, "a1" * 32, 10),
             (2, "iris-classifier", "2.0.0", "0xabc", 1, "b2" * 32, 11),
             (3, "mnist-cnn", "1.0.0", "0xdef", 2, "c3" * 32, 12)],
        )
        conn.execute("INSERT INTO datasets VALUES (1, 'iris-dataset', '0xabc', ?, 9)", ("d4" * 32,))
    return tmp_path


def ids(response):
    return [m["model_id"] for m in response.json()]


def test_search_models(index_db):
    assert ids(client.get("/models")) == [3, 2, 1]                 # vide = tous, plus récent d'abord
    assert ids(client.get("/models?search=iris")) == [2, 1]        # par nom
    assert ids(client.get("/models?search=2.0")) == [2]            # par version
    assert ids(client.get("/models?search=0xc3c3")) == [3]         # par début de hash
    first = client.get("/models?search=mnist").json()[0]
    assert first["weights_sha256"] == "0x" + "c3" * 32 and first["version"] == "1.0.0"


def test_search_datasets(index_db):
    assert [d["dataset_id"] for d in client.get("/datasets?search=iris").json()] == [1]


def test_old_index_gets_version_column(tmp_path, monkeypatch):
    db = tmp_path / "old.sqlite3"
    with sqlite3.connect(db) as conn:
        conn.execute("CREATE TABLE models (model_id INTEGER PRIMARY KEY, name TEXT NOT NULL, creator TEXT NOT NULL, "
                     "dataset_id INTEGER NOT NULL, weights_hash TEXT NOT NULL, block_number INTEGER NOT NULL, "
                     "deprecated INTEGER NOT NULL DEFAULT 0, deprecated_reason TEXT)")
    monkeypatch.setattr(settings, "index_db_path", str(db))
    with indexer._connect() as conn:
        assert "version" in {row[1] for row in conn.execute("PRAGMA table_info(models)")}

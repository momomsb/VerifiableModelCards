"""
Index de recherche local (BF9 "rechercher un modèle par nom", BF12 "afficher
l'historique des enregistrements").

Le contrat ne permet pas d'itérer sur les modèles/datasets enregistrés : le
backend écoute donc les événements ModelRegistered / DatasetRegistered /
ModelAttested / ModelDeprecated (§6.1 point 6) et construit un index SQLite,
qui reste purement informatif — la source de vérité reste toujours la
blockchain (relue à la demande via blockchain.get_model/get_dataset).
"""
from __future__ import annotations

import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Any

from app.blockchain import get_contract, get_web3
from app.config import settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS datasets (
    dataset_id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    creator TEXT NOT NULL,
    data_hash TEXT NOT NULL,
    block_number INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS models (
    model_id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    creator TEXT NOT NULL,
    dataset_id INTEGER NOT NULL,
    weights_hash TEXT NOT NULL,
    block_number INTEGER NOT NULL,
    deprecated INTEGER NOT NULL DEFAULT 0,
    deprecated_reason TEXT
);
CREATE TABLE IF NOT EXISTS attestations (
    model_id INTEGER NOT NULL,
    auditor TEXT NOT NULL,
    report_hash TEXT NOT NULL,
    block_number INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sync_state (
    id INTEGER PRIMARY KEY CHECK (id = 0),
    last_synced_block INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_models_name ON models(name);
CREATE INDEX IF NOT EXISTS idx_datasets_name ON datasets(name);
"""


def _connect() -> sqlite3.Connection:
    Path(settings.index_db_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(settings.index_db_path)
    conn.executescript(SCHEMA)
    return conn


def sync_index() -> dict[str, int]:
    """
    Relit les événements depuis le dernier bloc indexé et met à jour la base
    locale. À exécuter périodiquement (cron, tâche de fond) ou via
    `POST /index/sync`.
    """
    contract = get_contract()
    w3 = get_web3()
    latest_block = w3.eth.block_number

    with closing(_connect()) as conn:
        row = conn.execute("SELECT last_synced_block FROM sync_state WHERE id = 0").fetchone()
        from_block = (row[0] + 1) if row else settings.index_from_block

        if from_block > latest_block:
            return {"from_block": from_block, "to_block": latest_block, "new_events": 0}

        new_events = 0

        for ev in contract.events.DatasetRegistered().get_logs(from_block=from_block, to_block=latest_block):
            args = ev["args"]
            model = contract.functions.datasets(args["id"]).call()
            conn.execute(
                "INSERT OR REPLACE INTO datasets (dataset_id, name, creator, data_hash, block_number) "
                "VALUES (?, ?, ?, ?, ?)",
                (args["id"], model[3], args["creator"], args["dataHash"].hex(), ev["blockNumber"]),
            )
            new_events += 1

        for ev in contract.events.ModelRegistered().get_logs(from_block=from_block, to_block=latest_block):
            args = ev["args"]
            m = contract.functions.models(args["id"]).call()
            conn.execute(
                "INSERT OR REPLACE INTO models "
                "(model_id, name, creator, dataset_id, weights_hash, block_number, deprecated) "
                "VALUES (?, ?, ?, ?, ?, ?, 0)",
                (args["id"], m[3], args["creator"], args["datasetId"], args["weightsHash"].hex(), ev["blockNumber"]),
            )
            new_events += 1

        for ev in contract.events.ModelAttested().get_logs(from_block=from_block, to_block=latest_block):
            args = ev["args"]
            conn.execute(
                "INSERT INTO attestations (model_id, auditor, report_hash, block_number) VALUES (?, ?, ?, ?)",
                (args["modelId"], args["auditor"], args["reportHash"].hex(), ev["blockNumber"]),
            )
            new_events += 1

        for ev in contract.events.ModelDeprecated().get_logs(from_block=from_block, to_block=latest_block):
            args = ev["args"]
            conn.execute(
                "UPDATE models SET deprecated = 1, deprecated_reason = ? WHERE model_id = ?",
                (args["reason"], args["modelId"]),
            )
            new_events += 1

        conn.execute(
            "INSERT OR REPLACE INTO sync_state (id, last_synced_block) VALUES (0, ?)", (latest_block,)
        )
        conn.commit()

    return {"from_block": from_block, "to_block": latest_block, "new_events": new_events}


def search_models(query: str, limit: int = 20) -> list[dict[str, Any]]:
    with closing(_connect()) as conn:
        rows = conn.execute(
            "SELECT model_id, name, creator, dataset_id, weights_hash, deprecated "
            "FROM models WHERE name LIKE ? ORDER BY model_id DESC LIMIT ?",
            (f"%{query}%", limit),
        ).fetchall()
    return [
        {
            "model_id": r[0], "name": r[1], "creator": r[2],
            "dataset_id": r[3], "weights_sha256": "0x" + r[4], "deprecated": bool(r[5]),
        }
        for r in rows
    ]


def search_datasets(query: str, limit: int = 20) -> list[dict[str, Any]]:
    with closing(_connect()) as conn:
        rows = conn.execute(
            "SELECT dataset_id, name, creator, data_hash FROM datasets "
            "WHERE name LIKE ? ORDER BY dataset_id DESC LIMIT ?",
            (f"%{query}%", limit),
        ).fetchall()
    return [{"dataset_id": r[0], "name": r[1], "creator": r[2], "data_sha256": "0x" + r[3]} for r in rows]


def history(limit: int = 50) -> list[dict[str, Any]]:
    """BF12 : historique combiné des enregistrements, le plus récent d'abord."""
    with closing(_connect()) as conn:
        rows = conn.execute(
            "SELECT 'model', model_id, name, creator, block_number FROM models "
            "UNION ALL "
            "SELECT 'dataset', dataset_id, name, creator, block_number FROM datasets "
            "ORDER BY block_number DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [
        {"type": r[0], "id": r[1], "name": r[2], "creator": r[3], "block_number": r[4]} for r in rows
    ]

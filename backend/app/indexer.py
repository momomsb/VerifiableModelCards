"""
Index de recherche local (BF9 "rechercher un modèle par nom", BF12 "afficher
l'historique des enregistrements").

Le contrat ne permet ni de chercher par nom ni de lire l'historique en une
seule requête : le backend écoute donc les événements ModelRegistered / DatasetRegistered /
ModelAttested / ModelDeprecated (§6.1 point 6) et construit un index SQLite,
qui reste purement informatif — la source de vérité reste toujours la
blockchain (relue à la demande via blockchain.get_model/get_dataset).
"""
from __future__ import annotations

import sqlite3
import time
from contextlib import closing
from pathlib import Path
from typing import Any

from web3.exceptions import Web3Exception

from app.blockchain import ContractReadError, get_contract, get_web3
from app.config import settings

# Les derniers blocs ne sont pas indexés : un RPC public répartit les requêtes entre
# plusieurs nœuds, pas toujours synchronisés au même bloc (et ces blocs peuvent être réorganisés).
CONFIRMATIONS = 5
# Les RPC publics limitent la plage de blocs d'un eth_getLogs.
MAX_BLOCK_RANGE = 5_000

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
    version TEXT NOT NULL DEFAULT '',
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
    # Migration : les index créés avant l'ajout de la colonne `version` sont complétés.
    columns = {row[1] for row in conn.execute("PRAGMA table_info(models)")}
    if "version" not in columns:
        conn.execute("ALTER TABLE models ADD COLUMN version TEXT NOT NULL DEFAULT ''")
    return conn


_last_refresh = 0.0


def refresh_index(max_age_seconds: float = 15) -> None:
    """
    Synchronise l'index s'il date de plus de `max_age_seconds`. Appelé avant chaque recherche ;
    en cas d'erreur RPC, la recherche porte simplement sur l'index existant.
    """
    global _last_refresh
    if time.monotonic() - _last_refresh < max_age_seconds:
        return
    try:
        sync_index()
        _last_refresh = time.monotonic()
    except ContractReadError:
        pass


def sync_index() -> dict[str, int]:
    """
    Relit les événements depuis le dernier bloc indexé et met à jour la base
    locale. À exécuter périodiquement (cron, tâche de fond) ou via
    `POST /index/sync`.
    """
    try:
        contract = get_contract()
        latest_block = get_web3().eth.block_number - CONFIRMATIONS
        with closing(_connect()) as conn:
            row = conn.execute("SELECT last_synced_block FROM sync_state WHERE id = 0").fetchone()
            from_block = (row[0] + 1) if row else settings.index_from_block
            new_events = 0
            start = from_block
            while start <= latest_block:
                end = min(start + MAX_BLOCK_RANGE - 1, latest_block)
                new_events += _index_range(conn, contract, start, end)
                # Sauvegardé à chaque tranche : une erreur RPC ne fait pas tout recommencer.
                conn.execute("INSERT OR REPLACE INTO sync_state (id, last_synced_block) VALUES (0, ?)", (end,))
                conn.commit()
                start = end + 1
    except (Web3Exception, OSError) as exc:  # OSError couvre aussi les timeouts réseau (requests)
        raise ContractReadError(f"Erreur RPC pendant l'indexation : {exc}") from exc

    return {"from_block": from_block, "to_block": max(latest_block, from_block - 1), "new_events": new_events}


def _index_range(conn: sqlite3.Connection, contract: Any, from_block: int, to_block: int) -> int:
    """
    Indexe les événements du contrat entre deux blocs (inclus) et retourne leur nombre.
    Ne fait pas de commit : en cas d'erreur, la tranche entière est annulée puis relue.
    """
    blocks = {"from_block": from_block, "to_block": to_block}
    new_events = 0

    for ev in contract.events.DatasetRegistered().get_logs(**blocks):
        args = ev["args"]
        dataset = contract.functions.datasets(args["id"]).call()
        conn.execute(
            "INSERT OR REPLACE INTO datasets (dataset_id, name, creator, data_hash, block_number) "
            "VALUES (?, ?, ?, ?, ?)",
            (args["id"], dataset[3], args["creator"], args["dataHash"].hex(), ev["blockNumber"]),
        )
        new_events += 1

    for ev in contract.events.ModelRegistered().get_logs(**blocks):
        args = ev["args"]
        model = contract.functions.models(args["id"]).call()
        conn.execute(
            "INSERT OR REPLACE INTO models "
            "(model_id, name, version, creator, dataset_id, weights_hash, block_number, deprecated) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, 0)",
            (
                args["id"], model[3], model[4], args["creator"], args["datasetId"],
                args["weightsHash"].hex(), ev["blockNumber"],
            ),
        )
        new_events += 1

    for ev in contract.events.ModelAttested().get_logs(**blocks):
        args = ev["args"]
        conn.execute(
            "INSERT INTO attestations (model_id, auditor, report_hash, block_number) VALUES (?, ?, ?, ?)",
            (args["modelId"], args["auditor"], args["reportHash"].hex(), ev["blockNumber"]),
        )
        new_events += 1

    for ev in contract.events.ModelDeprecated().get_logs(**blocks):
        args = ev["args"]
        conn.execute(
            "UPDATE models SET deprecated = 1, deprecated_reason = ? WHERE model_id = ?",
            (args["reason"], args["modelId"]),
        )
        new_events += 1

    return new_events


def _hash_prefix(query: str) -> str:
    """Partie hexadécimale d'une requête, pour chercher par début de hash ("0xab..." ou "ab...")."""
    return query.lower().removeprefix("0x")


def search_models(query: str = "", limit: int = 50) -> list[dict[str, Any]]:
    """BF9 : modèles dont le nom ou la version contient `query`, ou dont le hash commence par `query`.
    Requête vide = tous les modèles, du plus récent au plus ancien."""
    q = query.strip()
    with closing(_connect()) as conn:
        rows = conn.execute(
            "SELECT model_id, name, version, creator, dataset_id, weights_hash, deprecated FROM models "
            "WHERE ? = '' OR name LIKE ? OR version LIKE ? OR weights_hash LIKE ? "
            "ORDER BY model_id DESC LIMIT ?",
            (q, f"%{q}%", f"%{q}%", f"{_hash_prefix(q)}%", limit),
        ).fetchall()
    return [
        {
            "model_id": r[0], "name": r[1], "version": r[2], "creator": r[3],
            "dataset_id": r[4], "weights_sha256": "0x" + r[5], "deprecated": bool(r[6]),
        }
        for r in rows
    ]


def search_datasets(query: str = "", limit: int = 50) -> list[dict[str, Any]]:
    """Datasets dont le nom contient `query` ou dont le hash commence par `query` (vide = tous)."""
    q = query.strip()
    with closing(_connect()) as conn:
        rows = conn.execute(
            "SELECT dataset_id, name, creator, data_hash FROM datasets "
            "WHERE ? = '' OR name LIKE ? OR data_hash LIKE ? ORDER BY dataset_id DESC LIMIT ?",
            (q, f"%{q}%", f"{_hash_prefix(q)}%", limit),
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

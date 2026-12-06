"""
Configuration du backend.

Toutes les valeurs sont surchargeables via variables d'environnement ou un
fichier .env (voir .env.example). Le backend ne détient AUCUNE clé privée :
il ne fait que lire la blockchain (fonctions `view`) et valider des cards.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", protected_namespaces=("settings_",)
    )

    # --- Blockchain (réseau Sepolia, cf. cahier des charges §7) ---
    rpc_url: str = "https://ethereum-sepolia-rpc.publicnode.com"
    chain_id: int = 11155111
    contract_address: str = "0x0000000000000000000000000000000000000000"
    contract_abi_path: str = str(BASE_DIR / "contracts" / "ModelRegistry.abi.json")

    # --- IPFS / hébergement externe (section 3.2 et 7) ---
    ipfs_gateway: str = "https://ipfs.io/ipfs/"
    http_fetch_timeout_seconds: int = 15

    # --- Index de recherche local (BF9, section 6.1 point 6) ---
    index_db_path: str = str(BASE_DIR / "data" / "index.sqlite3")
    index_from_block: int = 0

    # --- Schémas JSON (section 5.2) ---
    model_card_schema_path: str = str(BASE_DIR / "schemas" / "model_card.schema.json")
    dataset_card_schema_path: str = str(BASE_DIR / "schemas" / "dataset_card.schema.json")


settings = Settings()


def load_contract_abi() -> list:
    path = Path(settings.contract_abi_path)
    if not path.exists():
        raise FileNotFoundError(
            f"ABI introuvable à {path}. Exportez l'ABI réelle depuis Remix après "
            "compilation/déploiement du contrat ModelRegistry et placez-la à cet emplacement."
        )
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)

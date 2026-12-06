"""
Calcul des empreintes SHA-256 (BF3 : "calculer les hashes localement, sans
envoyer les fichiers à un serveur").

Ce module est utilisé par la CLI (exécutée en local sur la machine de
l'utilisateur) et par le backend uniquement pour comparer le hash d'une card
déjà téléchargée depuis son cardURI — jamais pour hasher les poids d'un
modèle envoyés par le réseau.
"""
from __future__ import annotations

import hashlib
from pathlib import Path

CHUNK_SIZE = 1024 * 1024  # 1 Mo


def sha256_file(path: str | Path) -> str:
    """SHA-256 d'un fichier local, au format commun : "0x" + 64 caractères hex minuscules."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(CHUNK_SIZE):
            h.update(chunk)
    return "0x" + h.hexdigest()


def sha256_bytes(data: bytes) -> str:
    """SHA-256 d'un contenu en mémoire (ex : une card), au format "0x" + 64 hex minuscules."""
    return "0x" + hashlib.sha256(data).hexdigest()


def hex_to_bytes32(hex_hash: str) -> bytes:
    """Convertit un hash hex (64 car.) en bytes32 attendu par le smart contract."""
    cleaned = hex_hash.lower().removeprefix("0x")
    if len(cleaned) != 64:
        raise ValueError(f"Hash invalide, 64 caractères hex attendus, reçu {len(cleaned)}.")
    return bytes.fromhex(cleaned)


def bytes32_to_hex(value: bytes) -> str:
    """Convertit un bytes32 renvoyé par web3.py en chaîne hex avec préfixe 0x."""
    return "0x" + value.hex()


def is_zero_hash(hex_hash: str) -> bool:
    """Le contrat utilise un hash nul (0x00...0) pour signaler 'absent'."""
    return hex_to_bytes32(hex_hash) == b"\x00" * 32

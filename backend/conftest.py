"""
Ce fichier est chargé automatiquement par pytest avant toute collecte de
tests, quelle que soit la commande utilisée (`pytest`, `pytest tests/`,
`python -m pytest`, depuis PowerShell, bash, etc.).

Il garantit que le dossier racine du projet (qui contient `app/`) est dans
sys.path, pour que `from app.hashing import ...` fonctionne dans les tests
sans dépendre de la façon dont pytest a été invoqué.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

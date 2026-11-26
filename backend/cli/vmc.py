#!/usr/bin/env python3
"""
CLI `vmc` — Cahier des charges, UC2 : "il dépose [le fichier] sur la page
« Vérifier », ou lance `vmc verify model.pkl` avec la CLI."

Tout le calcul de hash se fait sur la machine de l'utilisateur (BF3) ; seule
la lecture on-chain (gratuite) passe par le réseau. Usage :

    vmc hash model.pkl
    vmc verify model.pkl
    vmc validate-card model_card.json --type model
    vmc validate-card dataset_card.json --type dataset
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import click

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.blockchain import ContractReadError, full_verify_model  # noqa: E402
from app.hashing import sha256_file  # noqa: E402
from app.validation import validate_card_file  # noqa: E402


@click.group()
def cli() -> None:
    """VerifiableModelCards — outils en ligne de commande."""


@cli.command()
@click.argument("file_path", type=click.Path(exists=True, dir_okay=False))
def hash(file_path: str) -> None:  # noqa: A001 - nom imposé par l'énoncé (vmc hash)
    """Calcule et affiche le SHA-256 d'un fichier, localement."""
    click.echo(sha256_file(file_path))


@cli.command()
@click.argument("file_path", type=click.Path(exists=True, dir_okay=False))
def verify(file_path: str) -> None:
    """Calcule le hash d'un fichier puis vérifie son statut sur la blockchain (UC2)."""
    digest = sha256_file(file_path)
    click.echo(f"SHA-256 local : {digest}")

    try:
        result = full_verify_model(digest)
    except ContractReadError as exc:
        click.secho(f"Erreur de connexion à la blockchain : {exc}", fg="red")
        sys.exit(2)

    if result.status == "verified":
        click.secho("✔ VÉRIFIÉ", fg="green", bold=True)
        model = result.model
        click.echo(f"  Nom          : {model['name']} v{model['version']}")
        click.echo(f"  Créateur     : {model['creator']}")
        click.echo(f"  Dataset lié  : {model['dataset_id']}")
        click.echo(f"  Parent       : {model['parent_id'] or '—'}")
        click.echo(f"  Déprécié     : {'oui' if model['deprecated'] else 'non'}")
        click.echo(f"  Attestations : {len(result.attestations or [])}")
    elif result.status == "not_verified":
        click.secho("✘ NON VÉRIFIÉ", fg="red", bold=True)
        click.echo("  Le fichier a été modifié ou n'a jamais été enregistré.")
    elif result.status == "card_mismatch":
        click.secho("✘ NON VÉRIFIÉ — card modifiée", fg="red", bold=True)
        click.echo(f"  {result.detail}")
    else:  # card_unreachable
        click.secho("⚠ Poids reconnus, mais la model card est inaccessible", fg="yellow", bold=True)
        click.echo(f"  {result.detail}")
        sys.exit(1)


@cli.command(name="validate-card")
@click.argument("file_path", type=click.Path(exists=True, dir_okay=False))
@click.option("--type", "card_type", type=click.Choice(["model", "dataset"]), required=True)
def validate_card(file_path: str, card_type: str) -> None:
    """Valide une card JSON contre son schéma avant enregistrement (§6.1 point 2)."""
    result = validate_card_file(file_path, card_type)  # type: ignore[arg-type]
    click.echo(f"SHA-256 de la card : {result.computed_sha256}")
    if result.valid:
        click.secho("✔ Card valide", fg="green", bold=True)
    else:
        click.secho("✘ Card invalide :", fg="red", bold=True)
        for err in result.errors:
            click.echo(f"  - {err}")
        sys.exit(1)


@cli.command()
@click.argument("model_id", type=int)
def show(model_id: int) -> None:
    """Affiche la fiche complète d'un modèle (BF6), sans vérifier un fichier local."""
    from app.blockchain import get_attestations, get_model

    model = get_model(model_id)
    click.echo(json.dumps({**model, "attestations": get_attestations(model_id)}, indent=2, default=str))


if __name__ == "__main__":
    cli()

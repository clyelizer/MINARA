"""Interface en ligne de commande."""
import argparse
import getpass
import logging
import os
import sys

from proes_notes import __version__
from proes_notes.client import DEFAULT_BASE_URL, ProESClient
from proes_notes.clipboard import copy_text
from proes_notes.credentials import CredentialStore, Credentials
from proes_notes.exceptions import ProESNotesError
from proes_notes.formatting import render_note_details, render_notes


def build_parser():
    parser = argparse.ArgumentParser(prog="notes", description="Consulter ses notes ProES.")
    parser.add_argument(
        "-a", "--session", "--annee", dest="annee", type=int, metavar="N",
        help="session N dans la liste retournée (à partir de 1)",
    )
    parser.add_argument(
        "-v", "--verbose", action="store_true",
        help="afficher les champs bruts et appeler l'API de détail pour chaque module",
    )
    parser.add_argument("--no-copy", action="store_true",
                        help="désactiver la copie dans le presse-papiers")
    parser.add_argument("--debug", action="store_true",
                        help="journaux techniques, sans mot de passe")
    parser.add_argument("--forget", "--forget-credentials", dest="forget_credentials",
                        action="store_true",
                        help="supprimer les identifiants enregistrés dans le trousseau")
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    return parser


def _credentials():
    store = CredentialStore()
    try:
        saved = store.load()
    except ProESNotesError as exc:
        print(f"Trousseau indisponible : {exc}\nIdentifiants non sauvegardés.",
              file=sys.stderr)
        store = None
        saved = None
    if saved:
        return saved

    username = input("Identifiant ProES : ").strip()
    if not username:
        raise ProESNotesError("Identifiant vide.")
    password = getpass.getpass("Mot de passe ProES : ")
    if not password:
        raise ProESNotesError("Mot de passe vide.")

    credentials = Credentials(username, password)
    if store is not None:
        try:
            store.save(credentials)
            print("Identifiants enregistrés dans le trousseau système.")
        except ProESNotesError as exc:
            print(f"Identifiants non sauvegardés : {exc}", file=sys.stderr)
    return credentials


def _select_session(sessions, number):
    if not sessions:
        raise ProESNotesError("Aucune session retournée par ProES.")
    if number is not None:
        if number < 1 or number > len(sessions):
            raise ProESNotesError(f"Session {number} indisponible ; {len(sessions)} reçue(s).")
        return sessions[number - 1]
    active = next((item for item in sessions if item.active is True), None)
    if active is None:
        raise ProESNotesError(
            "Aucune session explicitement marquée active. Utiliser -a N pour choisir."
        )
    return active


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.annee is not None and args.annee < 1:
        parser.error("-a doit être supérieur ou égal à 1.")
    if args.forget_credentials:
        try:
            CredentialStore().delete()
            print("Identifiants supprimés du trousseau.")
            return 0
        except ProESNotesError as exc:
            print(f"Erreur : {exc}", file=sys.stderr)
            return 1

    logging.basicConfig(
        level=logging.DEBUG if args.debug else logging.WARNING,
        format="%(levelname)s: %(message)s",
    )
    try:
        credentials = _credentials()
        client = ProESClient(os.environ.get("PROES_BASE_URL", DEFAULT_BASE_URL))
        client.login(credentials.username, credentials.password)
        client.load_notes_page()
        session = _select_session(client.get_sessions(), args.annee)
        rows = client.get_notes(session.inscription_id)
        report = (
            f"ProES Notes — {session.label}\n"
            f"{'=' * 72}\n"
            f"{render_notes(rows, args.verbose)}"
        )

        if args.verbose:
            detail_sections = []
            for row in rows:
                instance_id = row.get("element_id")
                if instance_id in (None, ""):
                    continue
                details = client.get_note_detail(instance_id)
                detail_sections.append(
                    f"{row.get('module', 'Module')} — détail\n"
                    f"{render_note_details(details)}"
                )
            if detail_sections:
                report += "\n\nDÉTAILS DES MODULES\n" + "\n\n".join(detail_sections)
            report += (
                "\n\nNote : les intitulés des champs non confirmés restent à identifier "
                "dans le JavaScript du bloc étudiant."
            )

        print(report)
        if rows and not args.no_copy:
            print("\nRelevé copié." if copy_text(report) else
                  "\nPresse-papiers indisponible ; voir la documentation.", file=sys.stderr)
        return 0
    except ProESNotesError as exc:
        print(f"Erreur : {exc}", file=sys.stderr)
        if args.debug:
            logging.exception("Diagnostic")
        return 1
    except KeyboardInterrupt:
        print("\nInterrompu.", file=sys.stderr)
        return 130


if __name__ == "__main__":
    raise SystemExit(main())

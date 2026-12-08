"""Interface en ligne de commande."""
import argparse
import getpass
import logging
import os
import re
import sys

from proes_notes import __version__
from proes_notes.client import DEFAULT_BASE_URL, ProESClient
from proes_notes.clipboard import copy_text
from proes_notes.credentials import CredentialStore, Credentials
from proes_notes.exceptions import ProESNotesError
from proes_notes.formatting import format_results


def build_parser():
    parser = argparse.ArgumentParser(
        prog="notes",
        description="Consulter ses notes universitaires ProES.",
    )
    parser.add_argument(
        "-a", "--annee", "--session", dest="annee",
        type=int, choices=[1, 2], metavar="{1,2}",
        help="année à consulter : 1 ou 2 (libellés 1A ou 2A)",
    )
    parser.add_argument(
        "-v", "--verbose", action="store_true",
        help="afficher également les valeurs CC et partiel",
    )
    parser.add_argument("--no-copy", action="store_true",
                        help="désactiver la copie dans le presse-papiers")
    parser.add_argument("--debug", action="store_true",
                        help="journaux techniques, sans mot de passe")
    parser.add_argument(
        "--forget", "--forget-credentials", dest="forget_credentials",
        action="store_true",
        help="supprimer les identifiants enregistrés dans le trousseau",
    )
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    return parser


def _credentials():
    store = CredentialStore()
    try:
        saved = store.load()
    except ProESNotesError as exc:
        print(
            f"Trousseau indisponible : {exc}\nIdentifiants non sauvegardés.",
            file=sys.stderr,
        )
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


def _select_session(sessions, year):
    if not sessions:
        raise ProESNotesError("Aucune session universitaire retournée.")

    if year is not None:
        pattern = re.compile(
            rf"(?<![A-Z0-9]){year}A(?![A-Z0-9])",
            re.IGNORECASE,
        )
        matches = [item for item in sessions if pattern.search(item.label)]
        if len(matches) != 1:
            raise ProESNotesError(
                f"Session {year}A introuvable ou sélection ambiguë."
            )
        return matches[0]

    active = [item for item in sessions if item.active is True]
    if len(active) != 1:
        raise ProESNotesError(
            "Impossible de déterminer une session active unique."
        )
    return active[0]


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)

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
        client.initialize_portal()
        client.load_notes_page()
        sessions = client.get_sessions()

        if args.debug:
            logging.debug("Sessions reçues : %s", [
                {"label": item.label, "active": item.active}
                for item in sessions
            ])

        session = _select_session(sessions, args.annee)
        rows = client.get_notes(session.inscription_id)
        report = format_results(session, rows, args.verbose)
        print("\n" + report)

        if not args.no_copy:
            if copy_text(report):
                print("\n>>> Résultat copié dans le presse-papiers.")
            else:
                print("\n[ATTENTION] Presse-papiers indisponible.", file=sys.stderr)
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

"""Modèles ProES et parseurs des réponses ReponseList."""

from dataclasses import dataclass
from typing import Any

from proes_notes.exceptions import ResponseShapeError


@dataclass(frozen=True)
class AcademicSession:
    inscription_id: str
    label: str
    active: bool | None = None
    program_session_id: str | None = None


# Indices observés dans ReponseList.data pour les notes.
# Le champ 9 reste volontairement non interprété jusqu'à vérification du JS.
NOTE_ROW_FIELDS = (
    "element_id",                 # 0
    "programme_session",          # 1
    "module",                     # 2
    "study_year",                 # 3
    "td_group",                   # 4
    "note_cc",                    # 5 : mapping provisoire, à confirmer dans le JS
    "not_counted_status",         # 6 : libellé « Non / No » dans l'échantillon
    "note_partiel",               # 7 : mapping provisoire, à confirmer dans le JS
    "module_average",             # 8 : colonne « Moyenne module » du HTML
    "field_9_unconfirmed",        # 9 : conservé sans interprétation
    "ects",                       # 10 : crédits ECTS
    "curriculum_code",            # 11
    "curriculum_label",           # 12 : « Cursus » dans le HTML
)


def _extract_rows(payload: Any, context: str) -> list[Any]:
    """Extrait ReponseList.data sans perdre les valeurs ni deviner les colonnes."""
    current = payload
    for _ in range(5):
        if isinstance(current, dict) and "d" in current:
            current = current["d"]
            continue
        break

    if isinstance(current, dict):
        if isinstance(current.get("data"), list):
            return current["data"]
        for key in ("rows", "result", "results", "items", "table", "tables"):
            if key in current:
                try:
                    return _extract_rows(current[key], context)
                except ResponseShapeError:
                    pass

    if isinstance(current, list):
        if not current:
            return []
        if all(isinstance(row, (list, dict)) for row in current):
            return current

    raise ResponseShapeError(
        f"Réponse {context} inconnue : collection ReponseList.data introuvable."
    )


def _normalise_key(value: object) -> str:
    return "".join(character for character in str(value).lower() if character.isalnum())


def _dict_value(row: dict[str, Any], aliases: tuple[str, ...]) -> Any:
    indexed = {_normalise_key(key): value for key, value in row.items()}
    for alias in aliases:
        value = indexed.get(_normalise_key(alias))
        if value not in (None, ""):
            return value
    return None


def _as_bool(value: Any) -> bool | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return value
    normalised = str(value).strip().lower()
    if normalised in {"true", "1", "yes", "oui"}:
        return True
    if normalised in {"false", "0", "no", "non"}:
        return False
    return None


def parse_sessions(payload: Any) -> list[AcademicSession]:
    """Parse les 4 colonnes observées : id programme, libellé, active, id inscription."""
    rows = _extract_rows(payload, "sessions")
    result: list[AcademicSession] = []

    for index, row in enumerate(rows):
        if isinstance(row, list):
            if len(row) < 4:
                raise ResponseShapeError(
                    f"Ligne de session {index + 1} : 4 champs attendus, {len(row)} reçus."
                )
            program_session_id, label, active_value, inscription_id = row[:4]
        elif isinstance(row, dict):
            program_session_id = _dict_value(
                row, ("id_session_programme", "idSessionProgramme", "id_session")
            )
            label = _dict_value(
                row, ("session", "libelle", "libelle_session", "designation", "nom", "text")
            )
            active_value = _dict_value(row, ("active", "est_active", "is_active", "selected"))
            inscription_id = _dict_value(
                row, (
                    "id_InscriptionSessionProgramme",
                    "idInscriptionSessionProgramme",
                    "id_inscription_session_programme",
                    "id_inscription",
                )
            )
            if None in (program_session_id, label, inscription_id):
                raise ResponseShapeError(
                    f"Ligne de session {index + 1} : propriétés nommées manquantes."
                )
        else:
            raise ResponseShapeError(f"Ligne de session {index + 1} invalide.")

        result.append(
            AcademicSession(
                inscription_id=str(inscription_id),
                label=str(label),
                active=_as_bool(active_value),
                program_session_id=str(program_session_id),
            )
        )
    return result


def parse_note_rows(payload: Any) -> list[dict[str, Any]]:
    """Convertit les lignes notes à 13 champs en dictionnaires nommés.

    Les champs dont l'intitulé exact n'est pas démontré restent identifiés
    explicitement comme provisoires ou non interprétés.
    """
    rows = _extract_rows(payload, "notes")
    result: list[dict[str, Any]] = []

    for index, row in enumerate(rows):
        if isinstance(row, dict):
            result.append(row)
            continue
        if not isinstance(row, list) or len(row) < len(NOTE_ROW_FIELDS):
            received = len(row) if isinstance(row, list) else "non tabulaire"
            raise ResponseShapeError(
                f"Ligne de notes {index + 1} : 13 champs attendus, {received} reçus."
            )
        record = dict(zip(NOTE_ROW_FIELDS, row[:len(NOTE_ROW_FIELDS)]))
        for extra_index, value in enumerate(row[len(NOTE_ROW_FIELDS):], start=13):
            record[f"extra_{extra_index}"] = value
        result.append(record)

    return result

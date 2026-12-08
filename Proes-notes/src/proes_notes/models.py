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


# Les valeurs 5, 6, 7 et 9 sont conservées par index : leur sens métier
# n'a pas encore été confirmé par le JavaScript du bloc étudiant.
NOTE_ROW_FIELDS = (
    "element_id", "programme_session", "module", "study_year", "td_group",
    "field_5_unconfirmed", "field_6_unconfirmed", "field_7_unconfirmed",
    "module_average", "field_9_unconfirmed", "ects", "curriculum_code",
    "curriculum_label",
)

# Pour ERP_K8_Notes_Etudiant_Detail : seuls les trois premiers champs
# sont identifiés avec certitude à partir de l'appel et de la réponse observés.
NOTE_DETAIL_FIELDS = (
    "instance_module_id", "module_label", "td_group",
    "detail_field_3_unconfirmed", "detail_field_4_unconfirmed",
    "detail_field_5_unconfirmed", "detail_field_6_unconfirmed",
    "detail_field_7_unconfirmed", "detail_field_8_unconfirmed",
)


def _extract_rows(payload: Any, context: str) -> list[Any]:
    current = payload
    for _ in range(5):
        if isinstance(current, dict) and "d" in current:
            current = current["d"]
            continue
        break

    if isinstance(current, dict):
        error = current.get("erreur")
        if error:
            raise ResponseShapeError(f"Erreur retournée par ProES ({context}) : {error}")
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


def _map_fixed_row(row: Any, fields: tuple[str, ...], context: str, index: int):
    if isinstance(row, dict):
        return row
    if not isinstance(row, list) or len(row) < len(fields):
        received = len(row) if isinstance(row, list) else "non tabulaire"
        raise ResponseShapeError(
            f"Ligne {context} {index + 1} : {len(fields)} champs attendus, {received} reçus."
        )
    record = dict(zip(fields, row[:len(fields)]))
    for extra_index, value in enumerate(row[len(fields):], start=len(fields)):
        record[f"extra_{extra_index}"] = value
    return record


def parse_sessions(payload: Any) -> list[AcademicSession]:
    """Parse les 4 colonnes observées : id programme, libellé, actif, id inscription."""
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

        result.append(AcademicSession(
            inscription_id=str(inscription_id),
            label=str(label),
            active=_as_bool(active_value),
            program_session_id=str(program_session_id),
        ))
    return result


def parse_note_rows(payload: Any) -> list[dict[str, Any]]:
    rows = _extract_rows(payload, "notes")
    return [
        _map_fixed_row(row, NOTE_ROW_FIELDS, "notes", index)
        for index, row in enumerate(rows)
    ]


def parse_note_details(payload: Any) -> list[dict[str, Any]]:
    """Parse les 9 champs du détail ; les champs 3 à 8 restent non interprétés."""
    rows = _extract_rows(payload, "détail des notes")
    return [
        _map_fixed_row(row, NOTE_DETAIL_FIELDS, "détail des notes", index)
        for index, row in enumerate(rows)
    ]

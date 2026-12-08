"""Modèles et extraction prudente des réponses JSON."""
from dataclasses import dataclass
from typing import Any

from proes_notes.exceptions import ResponseShapeError


@dataclass(frozen=True)
class AcademicSession:
    inscription_id: str
    label: str
    active: bool | None = None


def _rows(value: Any):
    if isinstance(value, list):
        if not value:
            return []
        if all(isinstance(row, dict) for row in value):
            return value
        for item in value:
            result = _rows(item)
            if result is not None:
                return result
    if isinstance(value, dict):
        for key in ("rows", "data", "result", "results", "items", "table", "tables"):
            if key in value:
                result = _rows(value[key])
                if result is not None:
                    return result
        for item in value.values():
            result = _rows(item)
            if result is not None:
                return result
    return None


def extract_rows(payload: Any, context: str):
    result = _rows(payload)
    if result is None:
        raise ResponseShapeError(
            f"Structure de réponse {context} inconnue ; aucun indice de tableau n'est deviné."
        )
    return result


def _value(row, aliases):
    normalized = {
        "".join(c for c in str(k).lower() if c.isalnum()): v
        for k, v in row.items()
    }
    for alias in aliases:
        key = "".join(c for c in alias.lower() if c.isalnum())
        if normalized.get(key) not in (None, ""):
            return normalized[key]
    return None


def parse_sessions(payload: Any) -> list[AcademicSession]:
    result = []
    for row in extract_rows(payload, "sessions"):
        identifier = _value(row, (
            "id_InscriptionSessionProgramme", "idInscriptionSessionProgramme",
            "id_inscription_session_programme", "id_inscription",
        ))
        label = _value(row, (
            "session", "libelle", "libelle_session", "designation", "nom",
            "text", "annee_scolaire",
        ))
        if identifier is None or label is None:
            raise ResponseShapeError("Une session ne contient pas d'identifiant et de libellé reconnus.")
        active_value = _value(row, ("active", "est_active", "is_active", "selected", "session_active"))
        if active_value is None:
            active = None
        elif isinstance(active_value, bool):
            active = active_value
        else:
            active = str(active_value).strip().lower() in {"1", "true", "oui", "yes", "active"}
        result.append(AcademicSession(str(identifier), str(label), active))
    return result


def parse_note_rows(payload: Any):
    return extract_rows(payload, "notes")

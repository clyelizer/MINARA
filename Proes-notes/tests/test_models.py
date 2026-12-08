import pytest

from proes_notes.exceptions import ResponseShapeError
from proes_notes.models import extract_rows, parse_sessions


def test_parse_sessions_named_fields():
    sessions = parse_sessions([{
        "ID_InscriptionSessionProgramme": 60193,
        "Libelle": "INGENIEUR_CENTRALIEN - 2A_CI_26_27",
        "EstActive": True,
    }])
    assert sessions[0].inscription_id == "60193"
    assert sessions[0].active is True


def test_nested_rows():
    assert extract_rows({"d": {"result": {"rows": [{"x": 1}]}}}, "test") == [{"x": 1}]


def test_anonymous_columns_rejected():
    with pytest.raises(ResponseShapeError):
        parse_sessions([["60193", "session", "active"]])

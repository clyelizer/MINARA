import pytest

from proes_notes.exceptions import ResponseShapeError
from proes_notes.models import parse_note_rows, parse_sessions


def test_parse_sessions_from_reponselist_shape():
    payload = {
        "__type": "Konosys.Portal.ReponseList",
        "data": [
            ["9001", "Programme de test - Session A", "False", "70001"],
            ["9002", "Programme de test - Session B", "True", "70002"],
        ],
        "erreur": "",
    }
    sessions = parse_sessions(payload)
    assert sessions[0].program_session_id == "9001"
    assert sessions[0].inscription_id == "70001"
    assert sessions[0].active is False
    assert sessions[1].program_session_id == "9002"
    assert sessions[1].inscription_id == "70002"
    assert sessions[1].active is True


def test_parse_sessions_accepts_outer_d_envelope():
    payload = {
        "d": {
            "__type": "Konosys.Portal.ReponseList",
            "data": [["9002", "Programme test", "True", "70002"]],
        }
    }
    assert parse_sessions(payload)[0].inscription_id == "70002"


def test_parse_sessions_rejects_short_row():
    with pytest.raises(ResponseShapeError):
        parse_sessions({"data": [["9002", "Programme test", "True"]]})


def test_parse_notes_maps_thirteen_columns_and_preserves_unknown_field():
    row = [
        "880001", "Semestre test 2026-2027", "Module de démonstration",
        "2026 2027", "Groupe-test", "14.00", "Non / No", "",
        "15.00", "", "3.00", "CURSUS_TEST", "Cursus de démonstration",
    ]
    notes = parse_note_rows({
        "__type": "Konosys.Portal.ReponseList",
        "data": [row],
        "erreur": "",
    })
    assert notes[0]["element_id"] == "880001"
    assert notes[0]["note_cc"] == "14.00"
    assert notes[0]["not_counted_status"] == "Non / No"
    assert notes[0]["module_average"] == "15.00"
    assert notes[0]["field_9_unconfirmed"] == ""
    assert notes[0]["ects"] == "3.00"
    assert notes[0]["curriculum_label"] == "Cursus de démonstration"


def test_parse_notes_rejects_unexpected_short_row():
    with pytest.raises(ResponseShapeError):
        parse_note_rows({"data": [["id", "only", "three"]]})

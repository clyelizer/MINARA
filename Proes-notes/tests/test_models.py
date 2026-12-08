import pytest

from proes_notes.exceptions import ResponseShapeError
from proes_notes.models import parse_note_details, parse_note_rows, parse_sessions


def test_parse_sessions_from_synthetic_reponselist():
    payload = {
        "__type": "Konosys.Portal.ReponseList",
        "data": [
            ["9001", "Programme test - 1A", "False", "70001"],
            ["9002", "Programme test - 2A", "True", "70002"],
        ],
        "erreur": "",
    }
    sessions = parse_sessions(payload)
    assert sessions[0].program_session_id == "9001"
    assert sessions[0].inscription_id == "70001"
    assert sessions[0].active is False
    assert sessions[1].inscription_id == "70002"
    assert sessions[1].active is True


def test_parse_sessions_accepts_outer_d_envelope():
    payload = {"d": {"__type": "Konosys.Portal.ReponseList",
                     "data": [["9002", "Programme test", "True", "70002"]]}}
    assert parse_sessions(payload)[0].inscription_id == "70002"


def test_parse_sessions_rejects_short_row():
    with pytest.raises(ResponseShapeError):
        parse_sessions({"data": [["9002", "Programme test", "True"]]})


def test_parse_notes_uses_indexes_from_the_working_cli():
    row = [
        "880001", "Semestre test 2026-2027", "Module démo", "2026 2027",
        "Groupe-test", "14.50", "x6", "13.00", "16.00", "x9", "3.00",
        "CURSUS_TEST", "Cursus démo",
    ]
    notes = parse_note_rows({"__type": "Konosys.Portal.ReponseList", "data": [row]})
    assert notes[0]["element_id"] == "880001"
    assert notes[0]["module"] == "Module démo"
    assert notes[0]["note"] == "14.50"
    assert notes[0]["cc"] == "13.00"
    assert notes[0]["partiel"] == "16.00"


def test_parse_notes_accepts_shorter_rows_as_the_working_cli_does():
    row = ["880001", "Session", "Module", "Année", "TD", "14.50"]
    notes = parse_note_rows({"data": [row, ["skip", "short"]]})
    assert len(notes) == 1
    assert notes[0]["note"] == "14.50"
    assert "cc" not in notes[0]


def test_parse_note_details_nine_fields_without_guessing_labels():
    row = ["880001", "Module démo", "Groupe-test", "", "", "", "", "", "0.00"]
    details = parse_note_details({"__type": "Konosys.Portal.ReponseList", "data": [row]})
    assert details[0]["instance_module_id"] == "880001"
    assert details[0]["module_label"] == "Module démo"
    assert details[0]["td_group"] == "Groupe-test"


def test_parse_notes_rejects_unknown_outer_shape():
    with pytest.raises(ResponseShapeError):
        parse_note_rows({"unexpected": []})

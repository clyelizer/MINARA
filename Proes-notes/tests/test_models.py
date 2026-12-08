import pytest

from proes_notes.exceptions import ResponseShapeError
from proes_notes.models import parse_note_details, parse_note_rows, parse_sessions


def test_parse_sessions_from_synthetic_reponselist():
    payload = {
        "__type": "Konosys.Portal.ReponseList",
        "data": [
            ["9001", "Programme test - Session A", "False", "70001"],
            ["9002", "Programme test - Session B", "True", "70002"],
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


def test_parse_notes_maps_thirteen_columns_without_guessing_unknown_names():
    row = [
        "880001", "Semestre test 2026-2027", "Module démo", "2026 2027",
        "Groupe-test", "x5", "x6", "x7", "15.00", "x9", "3.00",
        "CURSUS_TEST", "Cursus démo",
    ]
    notes = parse_note_rows({"__type": "Konosys.Portal.ReponseList", "data": [row]})
    assert notes[0]["element_id"] == "880001"
    assert notes[0]["field_5_unconfirmed"] == "x5"
    assert notes[0]["field_6_unconfirmed"] == "x6"
    assert notes[0]["field_7_unconfirmed"] == "x7"
    assert notes[0]["module_average"] == "15.00"
    assert notes[0]["field_9_unconfirmed"] == "x9"
    assert notes[0]["ects"] == "3.00"


def test_parse_note_details_nine_fields_without_guessing_labels():
    row = ["880001", "Module démo", "Groupe-test", "", "", "", "", "", "0.00"]
    details = parse_note_details({"__type": "Konosys.Portal.ReponseList", "data": [row]})
    assert details[0]["instance_module_id"] == "880001"
    assert details[0]["module_label"] == "Module démo"
    assert details[0]["td_group"] == "Groupe-test"
    assert details[0]["detail_field_3_unconfirmed"] == ""
    assert details[0]["detail_field_8_unconfirmed"] == "0.00"


def test_parse_notes_rejects_unexpected_short_row():
    with pytest.raises(ResponseShapeError):
        parse_note_rows({"data": [["id", "only", "three"]]})

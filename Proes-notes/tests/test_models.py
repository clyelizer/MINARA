import pytest

from proes_notes.exceptions import ResponseShapeError
from proes_notes.models import parse_note_rows, parse_sessions


def test_parse_sessions_from_real_reponselist_shape():
    payload = {
        "__type": "Konosys.Portal.ReponseList",
        "data": [
            ["2556", "INGENIEUR_CENTRALIEN - 1A_CI_25_26", "False", "59550"],
            ["2574", "INGENIEUR_CENTRALIEN - 2A_CI_26_27", "True", "60193"],
        ],
        "erreur": "",
    }
    sessions = parse_sessions(payload)
    assert sessions[0].program_session_id == "2556"
    assert sessions[0].inscription_id == "59550"
    assert sessions[0].active is False
    assert sessions[1].program_session_id == "2574"
    assert sessions[1].inscription_id == "60193"
    assert sessions[1].active is True


def test_parse_sessions_accepts_outer_d_envelope():
    payload = {"d": {"__type": "Konosys.Portal.ReponseList",
                     "data": [["2574", "Session", "True", "60193"]]}}
    assert parse_sessions(payload)[0].inscription_id == "60193"


def test_parse_sessions_rejects_short_row():
    with pytest.raises(ResponseShapeError):
        parse_sessions({"data": [["2574", "Session", "True"]]})


def test_parse_notes_maps_thirteen_columns_and_preserves_unknown_field():
    row = [
        "1534784", "Semestre 5 2025-2026", "Algorithmique et programmation",
        "2025 2026", "Groupe-06-ING_S5", "18.00", "Non / No", "",
        "18.00", "", "1.00", "ECC_INGENIEUR", "Ingénieur Centralien",
    ]
    notes = parse_note_rows({
        "__type": "Konosys.Portal.ReponseList",
        "data": [row],
        "erreur": "",
    })
    assert notes[0]["element_id"] == "1534784"
    assert notes[0]["note_cc"] == "18.00"
    assert notes[0]["not_counted_status"] == "Non / No"
    assert notes[0]["module_average"] == "18.00"
    assert notes[0]["field_9_unconfirmed"] == ""
    assert notes[0]["ects"] == "1.00"
    assert notes[0]["curriculum_label"] == "Ingénieur Centralien"


def test_parse_notes_rejects_unexpected_short_row():
    with pytest.raises(ResponseShapeError):
        parse_note_rows({"data": [["id", "only", "three"]]})

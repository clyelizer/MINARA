import json
from unittest.mock import Mock

import pytest

from proes_notes.client import NOTES_PAGE_NAME, ProESClient, _unwrap
from proes_notes.exceptions import ResponseShapeError


def test_unwrap_asmx_string_payload():
    assert _unwrap({"d": json.dumps({"rows": [{"module": "Réseaux"}]})}) == {
        "rows": [{"module": "Réseaux"}]
    }


def test_unwrap_scalar():
    assert _unwrap({"d": "42"}) == 42


def test_load_notes_page_uses_observed_getpage_request():
    session = Mock()
    session.headers = {}
    response = Mock()
    page_response = {
        "__type": "Konosys.Portal.ReponsePage",
        "blocs": [NOTES_PAGE_NAME],
        "droits": ["DrMenuPortailEtudiant"],
        "dicos": [],
        "DivsModel": ["<div>notes</div>"],
        "LibrairiesCSS": [],
        "LibrairiesJS": [],
        "erreur": "",
    }
    response.json.return_value = {"d": page_response}
    session.post.return_value = response

    client = ProESClient("https://proes.example/", session=session)
    result = client.load_notes_page()

    assert result == page_response
    session.post.assert_called_once()
    args, kwargs = session.post.call_args
    assert args[0] == "https://proes.example/K8_api.asmx/GetPage"
    assert kwargs["json"] == {"page": "K8PC_ETUD_Bloc_MesCoursEtNotes"}
    assert kwargs["headers"]["Content-Type"] == "application/json; charset=utf-8"


def test_load_notes_page_rejects_unexpected_block():
    session = Mock()
    session.headers = {}
    response = Mock()
    response.json.return_value = {
        "d": {
            "blocs": ["another_block"],
            "droits": [],
            "dicos": [],
            "DivsModel": [],
            "LibrairiesCSS": [],
            "LibrairiesJS": [],
            "erreur": "",
        }
    }
    session.post.return_value = response

    client = ProESClient("https://proes.example/", session=session)
    with pytest.raises(ResponseShapeError, match="absent de 'blocs'"):
        client.load_notes_page()

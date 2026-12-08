import json

from proes_notes.client import _unwrap


def test_unwrap_asmx_string_payload():
    assert _unwrap({"d": json.dumps({"rows": [{"module": "Réseaux"}]})}) == {
        "rows": [{"module": "Réseaux"}]
    }


def test_unwrap_scalar():
    assert _unwrap({"d": "42"}) == 42

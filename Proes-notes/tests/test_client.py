import json
from unittest.mock import Mock

import pytest

from proes_notes.client import DEFAULT_BASE_URL, NOTES_PAGE_NAME, ProESClient, _find_login_form, _unwrap
from proes_notes.exceptions import AuthenticationError, ResponseShapeError


LOGIN_HTML = """
<html><body>
<form action="./PC_MV_login.aspx" method="post">
  <input type="hidden" name="__VIEWSTATE" value="view-state">
  <input type="hidden" name="__VIEWSTATEGENERATOR" value="generator">
  <input type="hidden" name="__EVENTVALIDATION" value="event-validation">
  <input type="hidden" name="__EVENTTARGET" value="">
  <input type="hidden" name="__EVENTARGUMENT" value="">
  <input type="hidden" name="__LASTFOCUS" value="">
  <input type="text" name="Username" id="Username">
  <input type="password" name="Password" id="Password">
  <input type="submit" name="Button1" id="Button1" value="Connecter">
  <select name="Langues" id="Langues">
    <option value="fr" selected="selected">Français</option>
    <option value="en">English</option>
  </select>
</form>
<form>
  <input type="text" name="Username">
  <input type="password" name="Password">
</form>
</body></html>
"""


def _mock_response(text="", url="https://proes.fecc.ma/systeme/K8_Accueil.aspx",
                   json_data=None):
    response = Mock()
    response.text = text
    response.url = url
    response.status_code = 200
    response.json.return_value = json_data
    response.raise_for_status.return_value = None
    return response


def test_default_base_url_points_to_systeme_directory():
    assert DEFAULT_BASE_URL == "https://proes.fecc.ma/systeme/"


def test_selects_webforms_form_by_exact_action():
    _, form = _find_login_form(LOGIN_HTML)
    assert form is not None
    assert form.get("action") == "./PC_MV_login.aspx"
    assert form.find("input", {"name": "__VIEWSTATE"})["value"] == "view-state"
    option = form.find("select", {"name": "Langues"}).find(
        "option", selected=True
    )
    assert option["value"] == "fr"


def test_login_posts_old_cli_payload_exactly():
    session = Mock()
    session.headers = {}
    session.get.return_value = _mock_response(
        text=LOGIN_HTML,
        url="https://proes.fecc.ma/systeme/PC_MV_login.aspx",
    )
    session.post.return_value = _mock_response(
        text="<html><body>Accueil</body></html>",
        url="https://proes.fecc.ma/systeme/K8_Accueil.aspx",
    )

    client = ProESClient(session=session)
    client.login("demo-user", "demo-password")

    session.get.assert_called_once_with(
        "https://proes.fecc.ma/systeme/PC_MV_login.aspx", timeout=25
    )
    session.post.assert_called_once_with(
        "https://proes.fecc.ma/systeme/PC_MV_login.aspx",
        data={
            "__VIEWSTATE": "view-state",
            "__VIEWSTATEGENERATOR": "generator",
            "__EVENTVALIDATION": "event-validation",
            "__EVENTTARGET": "",
            "__EVENTARGUMENT": "",
            "__LASTFOCUS": "",
            "Langues": "fr",
            "Username": "demo-user",
            "Password": "demo-password",
            "Button1": "Connecter",
        },
        timeout=25,
    )
    assert client.session.headers["User-Agent"] == "Mozilla/5.0"


def test_login_allows_a_home_page_with_an_unrelated_password_input():
    session = Mock()
    session.headers = {}
    session.get.return_value = _mock_response(
        text=LOGIN_HTML,
        url="https://proes.fecc.ma/systeme/PC_MV_login.aspx",
    )
    session.post.return_value = _mock_response(
        text='<html><form><input type="password" name="other"></form></html>',
        url="https://proes.fecc.ma/systeme/K8_Accueil.aspx",
    )
    ProESClient(session=session).login("demo-user", "demo-password")


def test_login_rejects_a_return_to_the_login_form():
    session = Mock()
    session.headers = {}
    session.get.return_value = _mock_response(
        text=LOGIN_HTML,
        url="https://proes.fecc.ma/systeme/PC_MV_login.aspx",
    )
    session.post.return_value = _mock_response(
        text='<html><input id="Password" type="password"></html>',
        url="https://proes.fecc.ma/systeme/PC_MV_login.aspx",
    )
    with pytest.raises(AuthenticationError, match="n'a pas"):
        ProESClient(session=session).login("demo-user", "wrong-password")


def test_unwrap_asmx_string_payload():
    assert _unwrap({"d": json.dumps({"rows": [{"module": "Réseaux"}]})}) == {
        "rows": [{"module": "Réseaux"}]
    }


def test_unwrap_scalar():
    assert _unwrap({"d": "42"}) == 42


def test_load_notes_page_uses_observed_getpage_request():
    session = Mock()
    session.headers = {}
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
    session.post.return_value = _mock_response(
        json_data={"d": page_response},
        url="https://proes.example/systeme/K8_api.asmx/GetPage",
    )
    client = ProESClient("https://proes.example/systeme/", session=session)
    assert client.load_notes_page() == page_response
    session.post.assert_called_once_with(
        "https://proes.example/systeme/K8_api.asmx/GetPage",
        json={"page": NOTES_PAGE_NAME},
        headers={"Content-Type": "application/json; charset=utf-8"},
        timeout=25,
    )


def test_load_notes_page_rejects_unexpected_block():
    session = Mock()
    session.headers = {}
    session.post.return_value = _mock_response(json_data={
        "d": {
            "blocs": ["another_block"], "droits": [], "dicos": [],
            "DivsModel": [], "LibrairiesCSS": [], "LibrairiesJS": [], "erreur": "",
        }
    })
    client = ProESClient("https://proes.example/systeme/", session=session)
    with pytest.raises(ResponseShapeError, match="absent de 'blocs'"):
        client.load_notes_page()

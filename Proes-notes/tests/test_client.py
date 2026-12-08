import json
from unittest.mock import Mock

import pytest

from proes_notes.client import (
    DEFAULT_BASE_URL, NOTES_PAGE_NAME, ProESClient, _find_login_form, _unwrap,
)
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


def test_selects_first_webforms_form_with_password_field():
    _, form = _find_login_form(LOGIN_HTML)
    assert form is not None
    assert form.get("action") == "./PC_MV_login.aspx"
    assert form.find("input", {"name": "__VIEWSTATE"})["value"] == "view-state"
    option = form.find("select", {"name": "Langues"}).find("option", selected=True)
    assert option["value"] == "fr"


def test_session_uses_the_same_browser_headers_as_the_working_cli():
    session = Mock()
    session.headers = {}
    ProESClient(session=session)
    assert session.headers["User-Agent"] == (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    )
    assert session.headers["Accept-Language"] == "fr-FR,fr;q=0.9"


def test_login_posts_the_working_cli_payload_and_referer():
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

    ProESClient(session=session).login("demo-user", "demo-password")

    session.get.assert_called_once_with(
        "https://proes.fecc.ma/systeme/PC_MV_login.aspx", timeout=30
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
        headers={"Referer": "https://proes.fecc.ma/systeme/PC_MV_login.aspx"},
        timeout=30,
        allow_redirects=True,
    )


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
    with pytest.raises(AuthenticationError, match="renvoyé le formulaire"):
        ProESClient(session=session).login("demo-user", "demo-password")


def test_initialize_portal_gets_home_after_login():
    session = Mock()
    session.headers = {}
    session.get.return_value = _mock_response(
        text="<html>Accueil</html>",
        url="https://proes.fecc.ma/systeme/K8_Accueil.aspx",
    )
    client = ProESClient(session=session)
    client.initialize_portal()
    session.get.assert_called_once_with(
        "https://proes.fecc.ma/systeme/K8_Accueil.aspx",
        headers={"Referer": "https://proes.fecc.ma/systeme/PC_MV_login.aspx"},
        timeout=30,
    )


def test_initialize_portal_detects_a_redirect_to_login():
    session = Mock()
    session.headers = {}
    session.get.return_value = _mock_response(
        text=LOGIN_HTML,
        url="https://proes.fecc.ma/systeme/PC_MV_login.aspx",
    )
    with pytest.raises(AuthenticationError, match="n'est pas authentifiée"):
        ProESClient(session=session).initialize_portal()


def test_unwrap_asmx_string_payload():
    assert _unwrap({"d": json.dumps({"rows": [{"module": "Réseaux"}]})}) == {
        "rows": [{"module": "Réseaux"}]
    }


def test_unwrap_scalar():
    assert _unwrap({"d": "42"}) == 42


def test_load_notes_page_uses_observed_headers_and_allows_dict_dicos():
    session = Mock()
    session.headers = {}
    page_response = {
        "__type": "Konosys.Portal.ReponsePage",
        "blocs": [NOTES_PAGE_NAME],
        "droits": ["DrMenuPortailEtudiant"],
        "dicos": {"fr": {"notes": "Notes"}},
        "DivsModel": ["<div>notes</div>"],
        "LibrairiesCSS": [],
        "LibrairiesJS": [],
        "erreur": "",
    }
    session.post.return_value = _mock_response(json_data={"d": page_response})
    client = ProESClient("https://proes.example/systeme/", session=session)
    assert client.load_notes_page() == page_response
    session.post.assert_called_once_with(
        "https://proes.example/systeme/K8_api.asmx/GetPage",
        json={"page": NOTES_PAGE_NAME},
        headers={
            "Content-Type": "application/json; charset=utf-8",
            "Accept": "application/json, text/javascript, */*; q=0.01",
            "X-Requested-With": "XMLHttpRequest",
            "Origin": "https://proes.example",
            "Referer": "https://proes.example/systeme/K8_Accueil.aspx",
        },
        timeout=30,
    )


def test_load_notes_page_rejects_empty_blocks():
    session = Mock()
    session.headers = {}
    session.post.return_value = _mock_response(json_data={"d": {"blocs": [], "erreur": ""}})
    client = ProESClient("https://proes.example/systeme/", session=session)
    with pytest.raises(ResponseShapeError, match="Aucun bloc"):
        client.load_notes_page()

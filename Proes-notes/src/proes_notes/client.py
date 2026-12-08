"""Client HTTP ProES pour le portail ASP.NET et ses endpoints ASMX."""
import json
import logging
from html.parser import HTMLParser
from urllib.parse import urljoin

import requests

from proes_notes.exceptions import AuthenticationError, PortalError, ResponseShapeError
from proes_notes.models import parse_note_details, parse_note_rows, parse_sessions

LOGGER = logging.getLogger(__name__)
# Le portail et ses endpoints ASMX sont servis sous /systeme/, pas à la racine.
DEFAULT_BASE_URL = "https://proes.fecc.ma/systeme/"
LOGIN_PAGE = "PC_MV_login.aspx"
NOTES_PAGE_NAME = "K8PC_ETUD_Bloc_MesCoursEtNotes"


class _Forms(HTMLParser):
    """Extrait les champs d'un formulaire HTML, y compris les listes <select>."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.forms = []
        self.current = None
        self.current_select = None
        self.current_option = None

    def handle_starttag(self, tag, attrs):
        attrs = {key: value or "" for key, value in attrs}
        tag = tag.lower()

        if tag == "form":
            self.current = {
                "action": attrs.get("action", ""),
                "method": (attrs.get("method") or "post").lower(),
                "fields": [],
            }
            self.forms.append(self.current)
            return

        if self.current is None:
            return

        if tag == "input":
            self.current["fields"].append({
                "name": attrs.get("name", ""),
                "id": attrs.get("id", ""),
                "type": (attrs.get("type") or "text").lower(),
                "value": attrs.get("value", ""),
            })
        elif tag == "select":
            self.current_select = {
                "name": attrs.get("name", ""),
                "first_value": None,
                "selected_value": None,
            }
        elif tag == "option" and self.current_select is not None:
            self.current_option = {
                "value": attrs.get("value"),
                "selected": "selected" in attrs,
                "text": "",
            }

    def handle_data(self, data):
        if self.current_option is not None:
            self.current_option["text"] += data

    def handle_endtag(self, tag):
        tag = tag.lower()

        if tag == "option" and self.current_option is not None:
            option = self.current_option
            value = option["value"]
            if value is None:
                value = option["text"].strip()
            if self.current_select["first_value"] is None:
                self.current_select["first_value"] = value
            if option["selected"]:
                self.current_select["selected_value"] = value
            self.current_option = None
        elif tag == "select" and self.current_select is not None:
            select = self.current_select
            value = (select["selected_value"] if select["selected_value"] is not None
                     else select["first_value"])
            if self.current is not None and select["name"]:
                self.current["fields"].append({
                    "name": select["name"],
                    "id": "",
                    "type": "select",
                    "value": value or "",
                })
            self.current_select = None
        elif tag == "form":
            self.current = None


def _find_login_form(html):
    parser = _Forms()
    parser.feed(html)
    candidates = [
        form for form in parser.forms
        if any(field["type"] == "password" for field in form["fields"])
    ]
    # Le vrai formulaire observé est action="./PC_MV_login.aspx".
    return next(
        (form for form in candidates
         if LOGIN_PAGE.lower() in form["action"].lower()),
        candidates[0] if candidates else None,
    )


def _unwrap(payload):
    for _ in range(5):
        if isinstance(payload, dict) and "d" in payload:
            payload = payload["d"]
        elif isinstance(payload, str):
            try:
                payload = json.loads(payload)
            except json.JSONDecodeError:
                break
        else:
            break
    return payload


class ProESClient:
    def __init__(self, base_url=DEFAULT_BASE_URL, timeout=25, session=None):
        self.base_url = base_url.rstrip("/") + "/"
        self.timeout = timeout
        self.session = session or requests.Session()
        # L'ancien client fonctionnel utilisait un User-Agent navigateur.
        self.session.headers.update({
            "User-Agent": "Mozilla/5.0",
            "Accept": "application/json, text/html;q=0.9, */*;q=0.8",
        })

    def login(self, username, password):
        """Reproduit le formulaire ASP.NET WebForms observé sur le portail."""
        login_url = urljoin(self.base_url, LOGIN_PAGE)
        try:
            page = self.session.get(login_url, timeout=self.timeout)
            page.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Impossible d'ouvrir la page de connexion ProES.") from exc

        # Le portail renvoie une page UTF-8 ; on force l'encodage comme l'ancien script.
        page.encoding = "utf-8"
        form = _find_login_form(page.text)
        if form is None:
            raise AuthenticationError(
                f"Formulaire de connexion ProES introuvable sur {page.url}."
            )

        fields = form["fields"]
        password_field = next(
            (field for field in fields if field["name"] == "Password"),
            next((field for field in fields if field["type"] == "password"), None),
        )
        username_field = next(
            (field for field in fields if field["name"] == "Username"),
            next((field for field in fields
                  if field["type"] in {"text", "email"} and field["name"]), None),
        )
        if password_field is None or username_field is None:
            raise AuthenticationError(
                "Les champs Username/Password du formulaire ProES sont introuvables."
            )

        # ASP.NET WebForms exige le renvoi des champs cachés (__VIEWSTATE,
        # __EVENTVALIDATION, etc.) et le portail attend aussi le select Langues.
        data = {
            field["name"]: field["value"]
            for field in fields
            if field["name"] and field["type"] == "hidden"
        }
        for field in fields:
            if field["name"] and field["type"] == "select":
                data[field["name"]] = field["value"]

        data[username_field["name"]] = username
        data[password_field["name"]] = password

        submit_field = next(
            (field for field in fields if field["name"] == "Button1"),
            next((field for field in fields if field["type"] == "submit"), None),
        )
        if submit_field is not None and submit_field["name"]:
            data[submit_field["name"]] = (
                submit_field["value"] or "Connecter"
            )

        action = urljoin(page.url, form["action"] or LOGIN_PAGE)
        try:
            if form["method"] == "get":
                response = self.session.get(action, params=data, timeout=self.timeout)
            else:
                response = self.session.post(action, data=data, timeout=self.timeout)
            response.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Échec pendant l'envoi du formulaire de connexion ProES.") from exc

        response.encoding = "utf-8"
        if _find_login_form(response.text) is not None:
            raise AuthenticationError(
                "Connexion refusée ou formulaire toujours présent après soumission. "
                "Vérifier les identifiants enregistrés avec notes --forget-credentials."
            )

        LOGGER.debug("Connexion ProES : réponse finale %s", response.url)

    def _post(self, route, payload):
        operation = payload.get("_fonction") or payload.get("page") or route
        LOGGER.debug("Appel ProES : %s", operation)
        try:
            response = self.session.post(
                urljoin(self.base_url, route), json=payload,
                headers={
                    "Content-Type": "application/json; charset=utf-8",
                    "X-Requested-With": "XMLHttpRequest",
                    "Referer": self.base_url,
                },
                timeout=self.timeout,
            )
            response.raise_for_status()
            return _unwrap(response.json())
        except requests.RequestException as exc:
            raise PortalError(f"Erreur HTTP pendant {operation}.") from exc
        except ValueError as exc:
            raise PortalError(f"Réponse JSON invalide pendant {operation}.") from exc

    def call_function(self, name):
        return self._post("K8_api.asmx/ExecuteFonction", {"_fonction": name})

    def call_function_with_params(self, name, params):
        return self._post("K8_api.asmx/ExecuteFonctionParams",
                          {"_fonction": name, "Params": params})

    def load_notes_page(self, page=NOTES_PAGE_NAME):
        """Charge le bloc étudiant via GetPage, selon le wrapper JavaScript observé."""
        payload = self._post("K8_api.asmx/GetPage", {"page": page})
        if not isinstance(payload, dict):
            raise ResponseShapeError("Réponse GetPage invalide : objet ReponsePage attendu.")
        error = payload.get("erreur")
        if error:
            raise PortalError(f"Erreur retournée par GetPage : {error}")
        blocks = payload.get("blocs")
        if not isinstance(blocks, list) or page not in blocks:
            raise ResponseShapeError(
                f"Réponse GetPage inattendue : le bloc {page!r} est absent de 'blocs'."
            )
        for key in ("droits", "dicos", "DivsModel", "LibrairiesCSS", "LibrairiesJS"):
            if not isinstance(payload.get(key), list):
                raise ResponseShapeError(
                    f"Réponse GetPage incomplète : propriété {key!r} absente ou invalide."
                )
        return payload

    def get_sessions(self):
        self.call_function("ERP_k8_retourne_idannee_activeAnneeScolaire")
        payload = self.call_function_with_params(
            "ERP_K8_Remplire_DropDown_SessionProgrammeNotesEtudiants",
            [{"code": "DebutAnnee", "contenu": "0", "sortie": "False"}],
        )
        return parse_sessions(payload)

    def get_notes(self, inscription_id):
        payload = self.call_function_with_params(
            "ERP_K8_Remplire_Notes_Etudiant_isp",
            [{"code": "id_InscriptionSessionProgramme",
              "contenu": str(inscription_id), "sortie": "False"}],
        )
        return parse_note_rows(payload)

    def get_note_detail(self, instance_module_id):
        """Récupère le détail d'un module (appel et paramètre observés)."""
        payload = self.call_function_with_params(
            "ERP_K8_Notes_Etudiant_Detail",
            [{"code": "id_inscriptioninstancemodule",
              "contenu": str(instance_module_id), "sortie": "False"}],
        )
        return parse_note_details(payload)

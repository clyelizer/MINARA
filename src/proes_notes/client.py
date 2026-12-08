"""Client HTTP ProES pour le portail et ses endpoints ASMX."""
import json
import logging
from html.parser import HTMLParser
from urllib.parse import urljoin

import requests

from proes_notes.exceptions import AuthenticationError, PortalError, ResponseShapeError
from proes_notes.models import parse_note_details, parse_note_rows, parse_sessions

LOGGER = logging.getLogger(__name__)
DEFAULT_BASE_URL = "https://proes.fecc.ma"
NOTES_PAGE_NAME = "K8PC_ETUD_Bloc_MesCoursEtNotes"


class _Forms(HTMLParser):
    def __init__(self):
        super().__init__()
        self.forms = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag.lower() == "form":
            self.current = {"action": attrs.get("action") or "",
                            "method": (attrs.get("method") or "post").lower(), "fields": []}
            self.forms.append(self.current)
        elif tag.lower() == "input" and self.current is not None:
            self.current["fields"].append({
                "name": attrs.get("name") or "", "id": attrs.get("id") or "",
                "type": (attrs.get("type") or "text").lower(),
                "value": attrs.get("value") or "",
            })

    def handle_endtag(self, tag):
        if tag.lower() == "form":
            self.current = None


def _find_login_form(html):
    parser = _Forms()
    parser.feed(html)
    return next((form for form in parser.forms
                 if any(field["type"] == "password" for field in form["fields"])), None)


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
        self.session.headers.update({"User-Agent": "ProES-Notes/0.1.0",
                                     "Accept": "application/json, text/html;q=0.9, */*;q=0.8"})

    def login(self, username, password):
        try:
            page = self.session.get(self.base_url, timeout=self.timeout)
            page.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Impossible d'ouvrir le portail ProES.") from exc
        form = _find_login_form(page.text)
        if form is None:
            raise AuthenticationError(
                "Formulaire de connexion standard introuvable ; le flux réel doit être relevé."
            )
        fields = form["fields"]
        password_field = next(f for f in fields if f["type"] == "password")
        candidates = [f for f in fields if f["type"] in {"text", "email"} and f["name"]]
        if not candidates:
            raise AuthenticationError("Champ identifiant introuvable.")
        username_field = next(
            (f for f in candidates if any(word in (f["name"] + f["id"]).lower()
             for word in ("user", "login", "matricule", "ident", "email"))),
            candidates[0],
        )
        data = {f["name"]: f["value"] for f in fields
                if f["name"] and f["type"] in {"hidden", "submit"}}
        data[username_field["name"]] = username
        data[password_field["name"]] = password
        action = urljoin(page.url, form["action"] or page.url)
        try:
            if form["method"] == "get":
                response = self.session.get(action, params=data, timeout=self.timeout)
            else:
                response = self.session.post(action, data=data, timeout=self.timeout)
            response.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Échec pendant la soumission du formulaire ProES.") from exc
        if _find_login_form(response.text) is not None:
            raise AuthenticationError("Le formulaire est toujours présent après la connexion.")

    def _post(self, route, payload):
        operation = payload.get("_fonction") or payload.get("page") or route
        LOGGER.debug("Appel ProES : %s", operation)
        try:
            response = self.session.post(
                urljoin(self.base_url, route), json=payload,
                headers={"Content-Type": "application/json; charset=utf-8",
                         "X-Requested-With": "XMLHttpRequest", "Referer": self.base_url},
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
        """Charge la page du bloc via GetPage, selon le wrapper JavaScript observé."""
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
        """Récupère le détail d'un module (appel API et paramètre observés)."""
        payload = self.call_function_with_params(
            "ERP_K8_Notes_Etudiant_Detail",
            [{"code": "id_inscriptioninstancemodule",
              "contenu": str(instance_module_id), "sortie": "False"}],
        )
        return parse_note_details(payload)

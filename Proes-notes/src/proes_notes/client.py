"""Client HTTP ProES pour le portail ASP.NET et ses endpoints ASMX."""
import json
import logging
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

from proes_notes.exceptions import AuthenticationError, PortalError, ResponseShapeError
from proes_notes.models import parse_note_details, parse_note_rows, parse_sessions

LOGGER = logging.getLogger(__name__)
DEFAULT_BASE_URL = "https://proes.fecc.ma/systeme/"
LOGIN_PAGE = "PC_MV_login.aspx"
NOTES_PAGE_NAME = "K8PC_ETUD_Bloc_MesCoursEtNotes"


def _find_login_form(html):
    """Sélectionne le formulaire de login WebForms réellement utilisé par ProES."""
    soup = BeautifulSoup(html, "html.parser")
    form = soup.find("form", action="./PC_MV_login.aspx")
    if form is None:
        form = next(
            (candidate for candidate in soup.find_all("form")
             if candidate.find("input", {"type": "password"})),
            None,
        )
    return soup, form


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
        # En-tête identique à celui de l'ancienne application qui avait réussi le login.
        self.session.headers.update({"User-Agent": "Mozilla/5.0"})

    def login(self, username, password):
        """Reproduit la fonction login() de l'ancienne CLI fonctionnelle."""
        login_url = urljoin(self.base_url, LOGIN_PAGE)
        try:
            page = self.session.get(login_url, timeout=self.timeout)
            page.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Impossible d'ouvrir la page de connexion ProES.") from exc

        page.encoding = "utf-8"
        soup, form = _find_login_form(page.text)
        if form is None:
            raise AuthenticationError(
                f"Formulaire de connexion ProES introuvable sur {page.url}."
            )

        # Reproduction du payload de l'ancienne version :
        # tous les inputs hidden, toutes les listes select, puis les trois
        # noms de champs confirmés par le formulaire réel.
        data = {
            item["name"]: item.get("value", "")
            for item in form.find_all("input", {"type": "hidden"})
            if item.get("name")
        }

        for select in form.find_all("select"):
            option = select.find("option", selected=True) or select.find("option")
            if select.get("name") and option is not None:
                data[select["name"]] = option.get(
                    "value", option.get_text(strip=True)
                )

        data.update({
            "Username": username,
            "Password": password,
            "Button1": "Connecter",
        })

        post_url = urljoin(page.url, form.get("action") or LOGIN_PAGE)
        try:
            response = self.session.post(post_url, data=data, timeout=self.timeout)
            response.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Échec pendant l'envoi du formulaire de connexion ProES.") from exc

        response.encoding = "utf-8"
        LOGGER.debug(
            "Réponse de connexion : HTTP %s ; URL finale %s",
            response.status_code, response.url,
        )

        # L'ancien script vérifiait la présence du champ Password sur la
        # page de connexion. On ajoute le contrôle d'URL pour éviter les faux
        # positifs si une autre page contient un champ password quelconque.
        still_on_login_page = LOGIN_PAGE.lower() in response.url.lower()
        if still_on_login_page and 'id="Password"' in response.text:
            raise AuthenticationError(
                "ProES a renvoyé le formulaire de connexion. Le serveur n'a pas "
                "accepté ce POST ; les identifiants peuvent être corrects, mais "
                "un champ ou un paramètre WebForms peut encore manquer."
            )

    def _post(self, route, payload):
        operation = payload.get("_fonction") or payload.get("page") or route
        LOGGER.debug("Appel ProES : %s", operation)
        try:
            response = self.session.post(
                urljoin(self.base_url, route),
                json=payload,
                headers={"Content-Type": "application/json; charset=utf-8"},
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
        return self._post(
            "K8_api.asmx/ExecuteFonctionParams",
            {"_fonction": name, "Params": params},
        )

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
            [{
                "code": "id_InscriptionSessionProgramme",
                "contenu": str(inscription_id),
                "sortie": "False",
            }],
        )
        return parse_note_rows(payload)

    def get_note_detail(self, instance_module_id):
        """Récupère le détail d'un module (appel et paramètre observés)."""
        payload = self.call_function_with_params(
            "ERP_K8_Notes_Etudiant_Detail",
            [{
                "code": "id_inscriptioninstancemodule",
                "contenu": str(instance_module_id),
                "sortie": "False",
            }],
        )
        return parse_note_details(payload)

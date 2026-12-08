"""Client HTTP ProES, reproduisant le flux de la CLI locale fonctionnelle."""
import json
import logging
from urllib.parse import urljoin, urlsplit

import requests
from bs4 import BeautifulSoup

from proes_notes.exceptions import AuthenticationError, PortalError, ResponseShapeError
from proes_notes.models import parse_note_details, parse_note_rows, parse_sessions

LOGGER = logging.getLogger(__name__)
DEFAULT_BASE_URL = "https://proes.fecc.ma/systeme/"
LOGIN_PAGE = "PC_MV_login.aspx"
HOME_PAGE = "K8_Accueil.aspx"
NOTES_PAGE_NAME = "K8PC_ETUD_Bloc_MesCoursEtNotes"


def _find_login_form(html):
    """Sélectionne le premier formulaire contenant un champ de mot de passe."""
    soup = BeautifulSoup(html, "html.parser")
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
    def __init__(self, base_url=DEFAULT_BASE_URL, timeout=30, session=None):
        self.base_url = base_url.rstrip("/") + "/"
        self.timeout = timeout
        self.session = session or requests.Session()
        self.session.headers.update({
            "User-Agent": (
                "Mozilla/5.0 (X11; Linux x86_64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/120.0.0.0 Safari/537.36"
            ),
            "Accept-Language": "fr-FR,fr;q=0.9",
        })

    @property
    def login_url(self):
        return urljoin(self.base_url, LOGIN_PAGE)

    @property
    def home_url(self):
        return urljoin(self.base_url, HOME_PAGE)

    @property
    def origin(self):
        parsed = urlsplit(self.base_url)
        return f"{parsed.scheme}://{parsed.netloc}"

    def login(self, username, password):
        try:
            page = self.session.get(self.login_url, timeout=self.timeout)
            page.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Impossible d'ouvrir la page de connexion ProES.") from exc

        page.encoding = "utf-8"
        _, form = _find_login_form(page.text)
        if form is None:
            raise AuthenticationError("Formulaire de connexion ProES introuvable.")

        data = {
            item["name"]: item.get("value", "")
            for item in form.find_all("input")
            if item.get("name") and item.get("type") == "hidden"
        }

        for select in form.find_all("select"):
            name = select.get("name")
            if not name:
                continue
            option = select.find("option", selected=True) or select.find("option")
            if option:
                data[name] = option.get(
                    "value", option.get_text(strip=True)
                )

        if not form.find("input", {"name": "Username"}):
            raise AuthenticationError("Champ Username introuvable dans le formulaire ProES.")
        if not form.find("input", {"name": "Password"}):
            raise AuthenticationError("Champ Password introuvable dans le formulaire ProES.")

        data["Username"] = username
        data["Password"] = password
        data["Button1"] = "Connecter"
        action = urljoin(page.url, form.get("action") or page.url)

        try:
            response = self.session.post(
                action,
                data=data,
                headers={"Referer": page.url},
                timeout=self.timeout,
                allow_redirects=True,
            )
            response.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Échec pendant l'envoi du formulaire de connexion ProES.") from exc

        response.encoding = "utf-8"
        response_soup = BeautifulSoup(response.text, "html.parser")
        password_input = response_soup.find("input", {"type": "password"})

        if password_input and "login" in response.url.lower():
            raise AuthenticationError(
                "ProES a renvoyé le formulaire de connexion. "
                "La réponse du serveur est restée sur la page de login."
            )

        LOGGER.debug(
            "Réponse de connexion : HTTP %s ; URL finale %s",
            response.status_code,
            response.url,
        )

    def initialize_portal(self):
        try:
            response = self.session.get(
                self.home_url,
                headers={"Referer": self.login_url},
                timeout=self.timeout,
            )
            response.raise_for_status()
        except requests.RequestException as exc:
            raise PortalError("Impossible de charger l'accueil ProES.") from exc

        if LOGIN_PAGE.lower() in response.url.lower():
            raise AuthenticationError(
                "La session ProES n'est pas authentifiée : l'accueil redirige vers la connexion."
            )

        LOGGER.debug(
            "Accueil ProES : HTTP %s ; URL finale %s",
            response.status_code,
            response.url,
        )
        return response

    def _post(self, route, payload):
        operation = payload.get("_fonction") or payload.get("page") or route
        headers = {
            "Content-Type": "application/json; charset=utf-8",
            "Accept": "application/json, text/javascript, */*; q=0.01",
            "X-Requested-With": "XMLHttpRequest",
            "Origin": self.origin,
            "Referer": self.home_url,
        }
        LOGGER.debug("Appel ProES : %s", operation)
        try:
            response = self.session.post(
                urljoin(self.base_url, route),
                json=payload,
                headers=headers,
                timeout=self.timeout,
            )
            response.raise_for_status()
            result = _unwrap(response.json())
        except requests.RequestException as exc:
            raise PortalError(f"Erreur HTTP pendant {operation}.") from exc
        except ValueError as exc:
            raise PortalError(f"Réponse JSON invalide pendant {operation}.") from exc

        if isinstance(result, dict) and result.get("erreur"):
            raise PortalError(f"Erreur ProES pendant {operation} : {result['erreur']}")
        return result

    def call_function(self, name):
        return self._post(
            "K8_api.asmx/ExecuteFonction",
            {"_fonction": name},
        )

    def call_function_with_params(self, name, params):
        return self._post(
            "K8_api.asmx/ExecuteFonctionParams",
            {"_fonction": name, "Params": params},
        )

    def load_notes_page(self, page=NOTES_PAGE_NAME):
        payload = self._post("K8_api.asmx/GetPage", {"page": page})
        if not isinstance(payload, dict):
            raise ResponseShapeError("Réponse GetPage invalide : objet ReponsePage attendu.")
        if not payload.get("blocs", []):
            raise ResponseShapeError("Aucun bloc retourné par GetPage.")
        return payload

    def initialize_school_year(self):
        return self.call_function("ERP_k8_retourne_idannee_activeAnneeScolaire")

    def get_sessions(self):
        self.initialize_school_year()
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
        payload = self.call_function_with_params(
            "ERP_K8_Notes_Etudiant_Detail",
            [{
                "code": "id_inscriptioninstancemodule",
                "contenu": str(instance_module_id),
                "sortie": "False",
            }],
        )
        return parse_note_details(payload)

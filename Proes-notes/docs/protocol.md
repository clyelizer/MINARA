# Protocole ProES : éléments observés

Cette documentation sépare les mécanismes confirmés par le JavaScript fourni, les réponses effectivement observées et les points qui restent à vérifier. Les champs inconnus sont conservés par index, sans interprétation.

## 1. Base du portail et transport ASMX

Le portail étudiant et ses appels ASMX sont servis sous :

~~~text
https://proes.fecc.ma/systeme/
~~~

Les fonctions JavaScript observées utilisent des requêtes HTTP POST avec Content-Type: application/json; charset=utf-8. Les réponses ASMX sont généralement enveloppées dans la propriété d.

| Fonction JavaScript | Endpoint | Corps JSON |
|---|---|---|
| Konosys_ChargePage(l_page) | K8_api.asmx/GetPage | { "page": l_page } |
| K8_Execute(_fonction, ...) | K8_api.asmx/ExecuteFonction | { "_fonction": _fonction } |
| K8_Executewithparams(_fonction, _params, ...) | K8_api.asmx/ExecuteFonctionParams | { "_fonction": _fonction, "Params": _params } |

Cette base /systeme/ concorde avec l'ancienne application locale : elle utilisait BASE = "https://proes.fecc.ma/systeme/" pour la connexion et les endpoints K8_api.asmx.

## 2. Authentification ASP.NET WebForms

Le flux qui avait déjà fonctionné dans l'ancienne application locale a été retrouvé dans l'historique de développement. Il est maintenant reproduit dans le client Python.

### Séquence observée

1. Requête GET vers /systeme/PC_MV_login.aspx.
2. Lecture du formulaire dont l'action est ./PC_MV_login.aspx.
3. Conservation des champs cachés ASP.NET, notamment __VIEWSTATE, __VIEWSTATEGENERATOR, __EVENTVALIDATION, __EVENTTARGET, __EVENTARGUMENT et __LASTFOCUS.
4. Lecture de la valeur sélectionnée (ou première valeur disponible) du contrôle select[name="Langues"].
5. Envoi du formulaire avec Username, Password et Button1=Connecter, en plus des champs cachés et de la langue.
6. Conservation des cookies dans la même session HTTP. La réponse observée après une connexion réussie était HTTP 200 avec une URL finale sous /systeme/K8_Accueil.aspx.

Les noms de champs envoyés sont donc :

| Champ | Source |
|---|---|
| __VIEWSTATE, __EVENTVALIDATION, etc. | Champs cachés du formulaire reçu |
| Langues | Option sélectionnée (ou première option) du menu déroulant |
| Username | Identifiant saisi par l'utilisateur |
| Password | Mot de passe saisi sans écho dans le terminal |
| Button1 | Valeur observée : Connecter |

Le client Python reproduit désormais l'extraction de l'ancienne CLI avec BeautifulSoup : il sélectionne explicitement le formulaire dont l'action est `./PC_MV_login.aspx`, collecte ses champs cachés, parcourt ses listes `select` et utilise l'option sélectionnée ou la première option, puis envoie `Username`, `Password` et `Button1=Connecter`. `beautifulsoup4` est donc une dépendance d'exécution. Les valeurs dynamiques du formulaire sont extraites à chaque connexion ; elles ne sont pas conservées dans le code source.

**État de validation :** l'ancienne application avait obtenu une réponse finale K8_Accueil.aspx. La nouvelle version reproduit le même schéma et ses tests automatisés vérifient l'URL, les champs et la détection d'un retour au formulaire ; un nouvel essai sur le portail depuis la distribution pipx reste nécessaire pour valider l'intégration complète.

## 3. Chargement du bloc étudiant : confirmé

Le wrapper fourni contient la séquence suivante :

~~~javascript
function Konosys_ChargePage(l_page) {
    var jsonData = JSON.stringify({ 'page': l_page });
    $.ajax({
        type: "POST",
        url: K8_Proprietes.webpath + "K8_api.asmx/GetPage",
        data: jsonData,
        contentType: "application/json; charset=utf-8"
    });
}
~~~

Pour l'espace étudiant, le nom transmis est K8PC_ETUD_Bloc_MesCoursEtNotes. Le corps exact est :

~~~json
{
  "page": "K8PC_ETUD_Bloc_MesCoursEtNotes"
}
~~~

La réponse observée est de type Konosys.Portal.ReponsePage. Elle comprend notamment :

| Propriété | Contenu observé |
|---|---|
| blocs | Identifiants des blocs chargés |
| droits | Droits associés à la page |
| dicos | Dictionnaire des libellés |
| DivsModel | Fragments HTML de la page et de la fenêtre de détail |
| LibrairiesCSS | Fragments/références CSS |
| LibrairiesJS | Fragments/références JavaScript |

Le portail assemble ces éléments dans #contenu_KS, charge ensuite le JavaScript associé au bloc et appelle Konosys_Bloc_<nom_du_bloc>(). Le client Python ne reproduit pas ce rendu navigateur : il appelle GetPage pour valider le chargement du bloc, puis interroge directement les endpoints de données.

## 4. Sessions : mapping observé

La fonction ERP_K8_Remplire_DropDown_SessionProgrammeNotesEtudiants est appelée via ExecuteFonctionParams avec le paramètre DebutAnnee égal à 0. Les lignes observées contiennent quatre valeurs :

| Index | Interprétation |
|---:|---|
| 0 | Identifiant de session de programme |
| 1 | Libellé de la session |
| 2 | Indicateur actif (True / False) |
| 3 | Identifiant d'inscription transmis à la fonction de notes |

Le champ d'index 3 est envoyé à ERP_K8_Remplire_Notes_Etudiant_isp sous le paramètre id_InscriptionSessionProgramme.

Le client appelle également ERP_k8_retourne_idannee_activeAnneeScolaire sans paramètre avant de charger les sessions, conformément à l'enchaînement relevé dans son implémentation.

## 5. Notes : 13 champs

La fonction ERP_K8_Remplire_Notes_Etudiant_isp renvoie des lignes de 13 valeurs. Le HTML de la réponse GetPage expose les colonnes visibles suivantes : session de programme, cursus, module, année d'étude, groupe TD, moyenne module, ECTS et action.

| Index | Clé interne actuelle | Niveau d'identification |
|---:|---|---|
| 0 | element_id | Utilisé comme identifiant d'instance module par l'appel de détail |
| 1 | programme_session | Session de programme |
| 2 | module | Libellé du module |
| 3 | study_year | Année d'étude |
| 4 | td_group | Groupe TD |
| 5 | field_5_unconfirmed | Signification métier non confirmée |
| 6 | field_6_unconfirmed | Signification métier non confirmée |
| 7 | field_7_unconfirmed | Signification métier non confirmée |
| 8 | module_average | Colonne « Moyenne module » identifiée dans le HTML |
| 9 | field_9_unconfirmed | Signification métier non confirmée |
| 10 | ects | ECTS |
| 11 | curriculum_code | Code cursus |
| 12 | curriculum_label | Libellé cursus |

Les champs 5, 6, 7 et 9 ne sont volontairement pas nommés selon une interprétation supposée. Le nom des clés Python reflète uniquement leur position.

## 6. Détail d'un module : appel et neuf champs

L'appel observé est ERP_K8_Notes_Etudiant_Detail, transmis par ExecuteFonctionParams :

~~~json
{
  "_fonction": "ERP_K8_Notes_Etudiant_Detail",
  "Params": [
    {
      "code": "id_inscriptioninstancemodule",
      "contenu": "<identifiant d'instance module>",
      "sortie": "False"
    }
  ]
}
~~~

La réponse observée contient neuf valeurs. Les trois premiers champs sont identifiés par le paramètre et par le contenu retourné ; les six autres restent inconnus :

| Index | Clé interne | Niveau d'identification |
|---:|---|---|
| 0 | instance_module_id | Identifiant d'instance module |
| 1 | module_label | Libellé du module |
| 2 | td_group | Groupe TD |
| 3 à 8 | detail_field_<index>_unconfirmed | Signification métier non confirmée |

Le mode notes -v appelle cet endpoint une fois par ligne de module disposant d'un identifiant. Le nombre de requêtes augmente donc avec le nombre de modules.

## 7. Vérifications restantes

Pour terminer l'interprétation métier, le JavaScript spécifique du bloc doit encore être inspecté, en particulier le code qui associe les index des tableaux aux cellules ou aux libellés HTML. Dans DevTools > Sources (Ctrl+Shift+F), rechercher :

- Konosys_Bloc_K8PC_ETUD_Bloc_MesCoursEtNotes
- ERP_K8_Remplire_Notes_Etudiant_isp
- ERP_K8_Notes_Etudiant_Detail

Cette étape n'est pas nécessaire pour reproduire le transport HTTP de la connexion et les endpoints déjà confirmés, mais elle est nécessaire pour attribuer des noms fiables aux champs inconnus.

Avant tout partage de diagnostic, supprimer les cookies, en-têtes Authorization, jetons CSRF, identifiants, notes personnelles et informations permettant d'accéder au compte. Ne jamais transmettre le mot de passe ou les cookies de session.

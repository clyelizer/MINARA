# Protocole ProES — référence de l'implémentation fonctionnelle

Les éléments de cette documentation proviennent du script local fourni comme référence et des structures observées précédemment. Les champs dont l'interprétation n'est pas établie conservent un nom neutre.

## Base et en-têtes

Le portail et ses endpoints sont sous :

~~~text
https://proes.fecc.ma/systeme/
~~~

La session HTTP utilise un User-Agent de navigateur Chrome et Accept-Language: fr-FR,fr;q=0.9. Le POST de connexion ajoute Referer égal à l'URL de la page de login.

Les appels ASMX utilisent :

- Content-Type: application/json; charset=utf-8
- Accept: application/json, text/javascript, */*; q=0.01
- X-Requested-With: XMLHttpRequest
- Origin: https://proes.fecc.ma
- Referer: https://proes.fecc.ma/systeme/K8_Accueil.aspx

## Authentification WebForms

Séquence :

1. GET /systeme/PC_MV_login.aspx.
2. Sélection du premier formulaire contenant input[type=password].
3. Extraction des inputs hidden et des contrôles select (option sélectionnée ou première option).
4. Ajout de Username, Password et Button1=Connecter.
5. POST vers l'action du formulaire, avec Referer égal à la page de login et suivi des redirections.
6. GET /systeme/K8_Accueil.aspx avec Referer égal à la page de login.

Les cookies sont conservés par la même requests.Session tout au long du flux.

## API ASMX

| Fonction | Endpoint | Corps |
|---|---|---|
| Konosys_ChargePage | K8_api.asmx/GetPage | { "page": "K8PC_ETUD_Bloc_MesCoursEtNotes" } |
| K8_Execute | K8_api.asmx/ExecuteFonction | { "_fonction": "ERP_k8_retourne_idannee_activeAnneeScolaire" } |
| K8_Executewithparams | K8_api.asmx/ExecuteFonctionParams | { "_fonction": "...", "Params": [...] } |

Le bloc étudiant est demandé avant la récupération des sessions. Ensuite, le client appelle la fonction d'année scolaire active puis ERP_K8_Remplire_DropDown_SessionProgrammeNotesEtudiants avec DebutAnnee=0.

## Sessions et notes

Les sessions retournent quatre valeurs : index 0 identifiant de session de programme, index 1 libellé, index 2 indicateur actif, index 3 identifiant d'inscription utilisé pour appeler les notes.

ERP_K8_Remplire_Notes_Etudiant_isp est appelée avec le paramètre id_InscriptionSessionProgramme égal à l'index 3 de la session sélectionnée.

Pour chaque ligne de notes, la CLI fonctionnelle utilise :

| Index | Usage CLI |
|---:|---|
| 0 | Identifiant d'élément |
| 2 | Libellé du module |
| 5 | Note affichée |
| 7 | CC si présent |
| 8 | Partiel si présent |

Les autres colonnes sont conservées sans leur attribuer de signification non confirmée. Le mode -v affiche CC et partiel ; il n'ajoute pas de nouvel appel API par module.

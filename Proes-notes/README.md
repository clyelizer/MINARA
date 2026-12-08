# ProES Notes

CLI Python non officielle pour consulter ses notes sur le portail ProES de l'École Centrale Casablanca.

[![ProES Notes checks](https://github.com/clyelizer/MINARA/actions/workflows/proes-notes.yml/badge.svg)](https://github.com/clyelizer/MINARA/actions/workflows/proes-notes.yml)

> **Version 0.1.4 :** la séquence HTTP du script local fonctionnel a été reprise dans le paquet : mêmes en-têtes de session, même POST WebForms (champs cachés, langue, Referer), ouverture de l'accueil avant les appels ASMX, et mêmes index pour note, CC et partiel. Les tests vérifient ces requêtes ; ils ne simulent pas une authentification réelle sur le portail.

## Fonctionnalités

- Connexion au portail via son formulaire ASP.NET WebForms.
- Ouverture de K8_Accueil.aspx après le POST de connexion.
- Appel de GetPage pour le bloc étudiant K8PC_ETUD_Bloc_MesCoursEtNotes.
- Récupération de l'année scolaire et des sessions.
- Sélection automatique de la session active ou sélection par année avec -a 1 / -a 2 (libellés 1A / 2A).
- Affichage des notes ; le mode -v ajoute les colonnes CC et partiel.
- Copie facultative du relevé dans le presse-papiers.
- Stockage des identifiants dans le trousseau natif du système.

## Installation depuis GitHub

Prérequis : Python 3.10 ou supérieur et pipx.

~~~bash
pipx install --force "git+https://github.com/clyelizer/MINARA.git#subdirectory=Proes-notes"
~~~

Puis vérifier l'installation :

~~~bash
notes --version
notes --help
~~~

La version attendue est 0.1.4.

## Utilisation

| Commande | Effet |
|---|---|
| notes | Utilise la session marquée active par le portail |
| notes -a 1 | Sélectionne la session dont le libellé contient 1A |
| notes -a 2 | Sélectionne la session dont le libellé contient 2A |
| notes -v | Affiche également CC et partiel |
| notes --no-copy | N'utilise pas le presse-papiers |
| notes --debug | Active les journaux techniques, sans afficher le mot de passe |
| notes --forget | Supprime les identifiants enregistrés dans le trousseau |
| notes --version | Affiche la version installée |

--forget-credentials reste accepté comme alias de --forget.

## Protocole

La base du portail est https://proes.fecc.ma/systeme/. Les endpoints ASMX utilisés sont GetPage, ExecuteFonction et ExecuteFonctionParams, sous K8_api.asmx/. Les en-têtes et l'ordre des opérations reprennent le script local fourni comme référence fonctionnelle.

Pour le détail des fonctions et des structures observées, consulter docs/protocol.md.

## Tests et limites de validation

La CI vérifie l'installation du paquet, la compilation et les tests sur Ubuntu, Windows et macOS avec Python 3.10 à 3.13. Ces tests portent sur les payloads et les réponses simulées. Ils ne peuvent pas prouver à eux seuls qu'un compte donné est accepté par le serveur ProES.

## Sécurité et portabilité

- Les identifiants sont conservés dans le trousseau natif (Keychain, Windows Credential Locker, Secret Service ou KWallet, selon le système).
- Si aucun backend natif reconnu n'est disponible, les identifiants ne sont pas enregistrés.
- Sous Linux, le presse-papiers peut nécessiter wl-clipboard, xclip ou xsel.
- --no-copy désactive explicitement la copie du relevé.
- Ne partage jamais de mot de passe, cookie, jeton, notes personnelles ou capture d'écran exposant ces informations.

Projet indépendant, non officiel et non affilié à l'établissement. Le dépôt ne déclare actuellement aucune licence open source : sa visibilité publique ne vaut pas autorisation de réutilisation.

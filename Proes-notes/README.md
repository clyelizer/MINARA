# ProES Notes

CLI Python non officielle pour consulter ses notes sur le portail ProES de l'École Centrale Casablanca.

[![ProES Notes checks](https://github.com/clyelizer/MINARA/actions/workflows/proes-notes.yml/badge.svg)](https://github.com/clyelizer/MINARA/actions/workflows/proes-notes.yml)

> **État du projet : flux de connexion migré, validation finale sur la CLI distribuée à effectuer.** Le mécanisme ASP.NET WebForms de l'ancienne application locale a été retrouvé et reproduit : page de connexion dédiée, champs cachés, sélecteur de langue, Username/Password et bouton Connecter. L'ancien test local avait abouti à une réponse sur K8_Accueil.aspx. Cette migration est maintenant couverte par des tests automatisés, mais une nouvelle connexion réelle depuis la version installée par pipx reste à confirmer.

## Fonctionnalités

- Connexion au portail via le formulaire ASP.NET WebForms observé.
- Appel de GetPage pour le bloc étudiant K8PC_ETUD_Bloc_MesCoursEtNotes.
- Récupération des sessions, sélection de la session active ou sélection explicite avec -a N.
- Récupération et affichage des notes dans un tableau texte.
- Mode détaillé -v, qui interroge l'API de détail pour chaque module.
- Copie facultative du relevé dans le presse-papiers.
- Stockage des identifiants dans le trousseau natif du système, jamais dans un fichier du projet.

## Installation depuis GitHub

Prérequis : Python 3.10 ou supérieur et pipx.

~~~bash
pipx install "git+https://github.com/clyelizer/MINARA.git#subdirectory=Proes-notes"
~~~

Pour remplacer une version déjà installée par la dernière version GitHub :

~~~bash
pipx install --force "git+https://github.com/clyelizer/MINARA.git#subdirectory=Proes-notes"
~~~

Puis vérifier l'installation :

~~~bash
notes --version
notes --help
~~~

Les étapes de test, de mise à jour, de désinstallation et de nettoyage des identifiants sont détaillées dans docs/installation.md.

## Utilisation

| Commande | Effet |
|---|---|
| notes | Utilise la session marquée active par le portail |
| notes -a 1 ou notes --session 1 | Sélectionne la première session retournée |
| notes -v | Affiche les champs bruts non confirmés et récupère le détail de chaque module |
| notes --no-copy | N'utilise pas le presse-papiers |
| notes --debug | Active les journaux techniques, sans afficher le mot de passe |
| notes --forget | Supprime les identifiants enregistrés dans le trousseau (alias : --forget-credentials) |
| notes --version | Affiche la version installée |

Le mode -v effectue une requête API supplémentaire par module. Il peut donc être sensiblement plus lent que le mode standard.

## Protocole et limites connues

Le détail des endpoints, des payloads et des structures de données observés est dans docs/protocol.md. Les champs dont la signification n'est pas confirmée restent identifiés par leur index ; aucune interprétation n'est déduite de leur seule valeur.

La connexion reproduit les éléments du formulaire ASP.NET observés dans l'ancienne application : champs cachés de WebForms, liste Langues, champs Username et Password, et bouton Button1=Connecter. Les appels ASMX sont envoyés sous /systeme/K8_api.asmx/, comme dans l'ancienne implémentation.

La réussite de la migration doit être confirmée par un essai réel de la nouvelle version avec un compte utilisateur. Les tests automatisés vérifient les requêtes construites et les réponses simulées ; ils ne se connectent pas au portail.

## Développement et tests

~~~bash
git clone https://github.com/clyelizer/MINARA.git
cd MINARA/Proes-notes
python -m venv .venv
# Linux/macOS :
. .venv/bin/activate
# Windows PowerShell :
# .venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
python -m pytest
~~~

La CI GitHub Actions vérifie la compilation et les tests sur Ubuntu, Windows et macOS avec Python 3.10, 3.11, 3.12 et 3.13.

## Sécurité et portabilité

- Le trousseau système est utilisé via keyring : Keychain, Windows Credential Locker, Secret Service ou KWallet, selon l'environnement.
- Si aucun backend natif reconnu n'est disponible, les identifiants ne sont pas enregistrés.
- Sous Linux, pyperclip peut nécessiter wl-clipboard, xclip ou xsel.
- --no-copy désactive explicitement la copie du relevé.
- Ne partage jamais de mot de passe, cookie, jeton, réponse contenant des notes personnelles ou capture d'écran exposant ces informations.

Projet indépendant, non officiel et non affilié à l'établissement. Le dépôt ne déclare actuellement aucune licence open source : sa visibilité publique ne vaut pas autorisation de réutilisation.

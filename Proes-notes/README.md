# ProES Notes

CLI Python non officielle pour consulter ses notes sur le portail ProES de l'École Centrale Casablanca.

[![ProES Notes checks](https://github.com/clyelizer/MINARA/actions/workflows/proes-notes.yml/badge.svg)](https://github.com/clyelizer/MINARA/actions/workflows/proes-notes.yml)

> **État du projet : prototype de consultation, intégration réelle encore à valider.** Les endpoints de consultation (chargement du bloc, sessions, notes et détail par module) sont implémentés à partir du JavaScript et des réponses du portail observés. En revanche, le flux HTTP de connexion n'a pas encore été validé sur une session réelle. L'installation et les tests automatisés réussis ne garantissent donc pas encore que la connexion au portail fonctionnera.

## Fonctionnalités

- Appel de `GetPage` pour le bloc étudiant `K8PC_ETUD_Bloc_MesCoursEtNotes`.
- Récupération des sessions, sélection de la session active ou sélection explicite avec `-a N`.
- Récupération et affichage des notes dans un tableau texte.
- Mode détaillé `-v`, qui interroge l'API de détail pour chaque module.
- Copie facultative du relevé dans le presse-papiers.
- Stockage des identifiants dans le trousseau natif du système, jamais dans un fichier du projet.

## Installation depuis GitHub

Prérequis : Python 3.10 ou supérieur et `pipx`.

~~~bash
pipx install "git+https://github.com/clyelizer/MINARA.git#subdirectory=Proes-notes"
~~~

Puis vérifier l'installation :

~~~bash
notes --version
notes --help
~~~

Les étapes de test, de mise à jour, de désinstallation et de nettoyage des identifiants sont détaillées dans [docs/installation.md](docs/installation.md).

## Utilisation

| Commande | Effet |
|---|---|
| `notes` | Utilise la session marquée active par le portail |
| `notes -a 1` ou `notes --session 1` | Sélectionne la première session retournée |
| `notes -v` | Affiche les champs bruts non confirmés et récupère le détail de chaque module |
| `notes --no-copy` | N'utilise pas le presse-papiers |
| `notes --debug` | Active les journaux techniques, sans afficher le mot de passe |
| `notes --forget-credentials` | Supprime les identifiants enregistrés dans le trousseau |
| `notes --version` | Affiche la version installée |

Le mode `-v` effectue une requête API supplémentaire par module. Il peut donc être sensiblement plus lent que le mode standard.

## Protocole et limites connues

Le détail des endpoints, des payloads et des structures de données observés est dans [docs/protocol.md](docs/protocol.md). Les champs dont la signification n'est pas confirmée restent identifiés par leur index ; aucune interprétation n'est déduite de leur seule valeur.

Le client de connexion actuel recherche un formulaire HTML standard et tente de le soumettre. Ce mécanisme n'a pas été confirmé avec le flux réel du portail. Le portail peut utiliser un traitement complémentaire que cette première version ne reproduit pas encore. Ne considère donc pas le programme comme opérationnel avant un test réel réussi.

## Développement et tests

~~~bash
git clone https://github.com/clyelizer/MINARA.git
cd MINARA/Proes-notes
python -m venv .venv
# Linux/macOS :
. .venv/bin/activate
# Windows PowerShell :
# .venv\\Scripts\\Activate.ps1
python -m pip install -e ".[dev]"
python -m pytest
~~~

La CI GitHub Actions vérifie la compilation et les tests sur Ubuntu, Windows et macOS avec Python 3.10, 3.11, 3.12 et 3.13.

## Sécurité et portabilité

- Le trousseau système est utilisé via `keyring` : Keychain, Windows Credential Locker, Secret Service ou KWallet, selon l'environnement.
- Si aucun backend natif reconnu n'est disponible, les identifiants ne sont pas enregistrés.
- Sous Linux, `pyperclip` peut nécessiter `wl-clipboard`, `xclip` ou `xsel`.
- `--no-copy` désactive explicitement la copie du relevé.
- Ne partage jamais de mot de passe, cookie, jeton, réponse contenant des notes personnelles ou capture d'écran exposant ces informations.

Projet indépendant, non officiel et non affilié à l'établissement. Le dépôt ne déclare actuellement aucune licence open source : sa visibilité publique ne vaut pas autorisation de réutilisation.
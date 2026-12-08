# Installation, test et désinstallation

## Prérequis

- Python 3.10 ou supérieur.
- `pipx` pour installer la commande indépendamment des projets Python locaux.
- Sous Linux, un service de trousseau (GNOME Keyring/Secret Service ou KWallet) est recommandé pour conserver les identifiants.
- Sous Linux, le presse-papiers peut nécessiter `wl-clipboard`, `xclip` ou `xsel`. Utiliser `--no-copy` pour ne pas dépendre du presse-papiers.

Sur Ubuntu, si `pipx` n'est pas déjà installé :

~~~bash
sudo apt update
sudo apt install pipx python3-venv
pipx ensurepath
~~~

Après `pipx ensurepath`, ouvrir un nouveau terminal ou recharger le shell. Cette commande peut ajouter le répertoire `~/.local/bin` au `PATH` dans la configuration du shell ; conserver cette entrée pour continuer à lancer les applications installées par `pipx`.

## Installer la version publiée sur GitHub

~~~bash
pipx install "git+https://github.com/clyelizer/MINARA.git#subdirectory=Proes-notes"
~~~

Vérifier la commande :

~~~bash
notes --version
notes --help
~~~

## Premier test du portail

Commencer sans le mode détaillé :

~~~bash
notes --no-copy --debug
~~~

La commande demande l'identifiant puis le mot de passe si aucun identifiant n'est déjà enregistré. Le mot de passe est saisi sans être affiché. Lorsque le trousseau natif est disponible, les identifiants saisis sont enregistrés dans ce trousseau. Si la connexion échoue à cause d'un identifiant ou d'un mot de passe erroné, exécuter `notes --forget-credentials` avant de recommencer avec les bons identifiants.

Le flux HTTP de connexion n'ayant pas encore été validé sur une session réelle, le programme peut échouer avant d'atteindre les endpoints de consultation. Un tel échec ne signifie pas que l'installation `pipx` est incorrecte. Ne partage pas de mot de passe, cookie, jeton ou réponse contenant des notes personnelles pour diagnostiquer le problème.

Une fois le premier test réussi, les commandes suivantes permettent de choisir explicitement la session et de consulter le détail :

~~~bash
notes -a 1 --no-copy
notes -a 1 -v --no-copy
~~~

Le mode `-v` déclenche une requête de détail par module. Il est préférable de vérifier d'abord le mode standard.

## Mettre à jour depuis GitHub

Pour réinstaller la version actuellement publiée sur la branche `main` :

~~~bash
pipx install --force "git+https://github.com/clyelizer/MINARA.git#subdirectory=Proes-notes"
~~~

Vérifier ensuite `notes --version`.

## Supprimer les identifiants enregistrés

Avant de désinstaller l'application, exécuter :

~~~bash
notes --forget-credentials
~~~

Cette commande supprime les entrées associées au service `proes-notes` dans le trousseau natif reconnu par l'application. Désinstaller le paquet ne supprime pas automatiquement ces entrées.

## Désinstaller

~~~bash
pipx uninstall proes-notes
~~~

Si une ancienne copie du projet a été clonée localement, supprimer uniquement le dossier concerné après avoir vérifié son chemin. Exemple si le clone se trouve dans `~/MINARA` :

~~~bash
rm -rf -- "$HOME/MINARA/Proes-notes"
~~~

Ne supprime pas le dossier parent `MINARA` s'il contient d'autres projets que tu souhaites conserver.

## Nettoyer une ancienne configuration Bash

Si une installation manuelle précédente avait ajouté un alias, une fonction ou un `PATH` dans `~/.bashrc`, inspecter les lignes concernées :

~~~bash
grep -nEi 'proes|proes-notes|MINARA|alias notes|notes\(\)' ~/.bashrc
~~~

Faire une sauvegarde avant modification :

~~~bash
cp ~/.bashrc ~/.bashrc.backup-$(date +%F-%H%M%S)
nano ~/.bashrc
~~~

Dans l'éditeur, retirer uniquement les alias, fonctions ou exports qui pointent vers l'ancienne copie locale du projet. Ne supprime pas tout le fichier et ne retire pas l'entrée `export PATH="$HOME/.local/bin:$PATH"` si elle a été ajoutée par `pipx ensurepath` : elle est nécessaire pour trouver les commandes installées par `pipx`.

Appliquer les changements :

~~~bash
source ~/.bashrc
hash -r
type -a notes
~~~

Après une installation `pipx` correcte, `notes` doit être résolu depuis le répertoire des exécutables `pipx` (généralement `~/.local/bin/notes`), et non depuis un ancien dossier de projet.
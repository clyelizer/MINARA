# Installation, test et désinstallation

## Prérequis

- Python 3.10 ou supérieur.
- pipx pour installer la commande indépendamment des projets Python locaux.
- Sous Linux, un service de trousseau (GNOME Keyring/Secret Service ou KWallet) est recommandé.
- Sous Linux, le presse-papiers peut nécessiter wl-clipboard, xclip ou xsel. Utiliser --no-copy pour ne pas en dépendre.

Sur Ubuntu, si pipx n'est pas installé :

~~~bash
sudo apt update
sudo apt install pipx python3-venv
pipx ensurepath
~~~

## Installer ou mettre à jour

~~~bash
pipx install --force "git+https://github.com/clyelizer/MINARA.git#subdirectory=Proes-notes"
notes --version
~~~

La version attendue est 0.1.4.

## Premier lancement

~~~bash
notes --no-copy --debug
~~~

La commande réutilise les identifiants présents dans le trousseau. Si aucun identifiant n'est enregistré, elle demande l'identifiant et le mot de passe ; le mot de passe n'est pas affiché.

La séquence réseau de la version 0.1.4 reprend le script local fourni comme référence : GET de la page de login, POST avec les champs cachés et la langue, en-tête Referer, puis GET de K8_Accueil.aspx avant les appels API. Le code utilise également les mêmes en-têtes HTTP pour les appels ASMX.

## Utilisation

~~~bash
notes
notes -a 1
notes -a 2
notes -a 1 -v
~~~

Sans option, la session explicitement marquée active est utilisée. -a 1 et -a 2 recherchent respectivement le libellé 1A et 2A. Le mode -v affiche les valeurs CC et partiel retournées par les index de l'ancienne CLI.

Pour désactiver la copie automatique :

~~~bash
notes --no-copy
~~~

## Identifiants enregistrés

Pour supprimer les identifiants du trousseau :

~~~bash
notes --forget
~~~

--forget-credentials reste disponible comme alias.

## Désinstaller

~~~bash
pipx uninstall proes-notes
~~~

La désinstallation du paquet ne supprime pas automatiquement les entrées du trousseau. Exécuter notes --forget avant de désinstaller si cette suppression est souhaitée.

## Nettoyer une ancienne configuration Bash

Inspecter les lignes liées à l'ancienne version :

~~~bash
grep -nEi 'proes|proes-notes|MINARA|alias notes|notes\(\)' ~/.bashrc
~~~

Faire une sauvegarde avant modification :

~~~bash
cp ~/.bashrc ~/.bashrc.backup-$(date +%F-%H%M%S)
nano ~/.bashrc
~~~

Retirer uniquement les alias, fonctions ou chemins qui pointent vers l'ancienne copie locale. Ne pas supprimer les autres configurations du fichier.

Puis :

~~~bash
source ~/.bashrc
hash -r
type -a notes
~~~

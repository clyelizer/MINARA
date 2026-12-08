# ProES Notes

CLI Python non officielle pour consulter ses notes sur le portail ProES de l'École Centrale Casablanca.

> **État : intégration des endpoints de consultation en cours de validation réelle.** Les appels de chargement de page (GetPage), sessions, notes et détail par module sont maintenant implémentés à partir du JavaScript et des réponses observés. Le flux HTTP de connexion reste à valider sur un compte de test ; ne considère pas encore cette version comme garantie opérationnelle.

## Utilisation visée

~~~bash
notes
notes -a 1
notes -a 2
notes -v
notes -a 1 -v
notes --no-copy
notes --debug
notes --forget-credentials
notes -h
~~~

L'option -a N sélectionne la N-ième session retournée par le portail (numérotation à partir de 1). Sans cette option, seule une session explicitement marquée active est sélectionnée.

Le mode -v récupère en plus le détail de chaque module via ERP_K8_Notes_Etudiant_Detail. Cela implique une requête API supplémentaire par module ; le mode normal ne fait pas ces appels.

## Installation

Python 3.10+ et [pipx](https://pipx.pypa.io/) :

~~~bash
pipx install "git+https://github.com/clyelizer/MINARA.git#subdirectory=Proes-notes"
~~~

Puis lancer notes.

Pour contribuer :

~~~bash
git clone https://github.com/clyelizer/MINARA.git
cd MINARA/Proes-notes
python -m venv .venv
~~~

Activation : Linux/macOS . .venv/bin/activate ; Windows PowerShell .venv\Scripts\Activate.ps1.

~~~bash
python -m pip install -e ".[dev]"
python -m pytest
~~~

## Sécurité

Les identifiants ne sont jamais écrits dans un fichier du projet. keyring utilise un backend natif reconnu : macOS Keychain, Windows Credential Locker, Secret Service ou KWallet. Si aucun backend reconnu n'est accessible, les identifiants sont demandés pour cette exécution et ne sont pas sauvegardés. Sous Linux, un service de trousseau peut être requis.

Le presse-papiers utilise pyperclip. Sous Linux, installer éventuellement wl-clipboard, xclip ou xsel. L'option --no-copy désactive la copie.

## Fonctions ProES identifiées

La page de notes est chargée par K8_api.asmx/GetPage avec le corps JSON {"page": "K8PC_ETUD_Bloc_MesCoursEtNotes"}. Les fonctions métier repérées dans le JavaScript du portail sont :

- ERP_k8_retourne_idannee_activeAnneeScolaire
- ERP_K8_Remplire_DropDown_SessionProgrammeNotesEtudiants avec DebutAnnee=0
- ERP_K8_Remplire_Notes_Etudiant_isp avec id_InscriptionSessionProgramme
- ERP_K8_Notes_Etudiant_Detail avec id_inscriptioninstancemodule

Les wrappers ASMX utilisés sont K8_api.asmx/GetPage, K8_api.asmx/ExecuteFonction et K8_api.asmx/ExecuteFonctionParams. Voir docs/protocol.md.

## Plateformes

Le code source est commun à Windows, macOS et Linux. La CI teste ces systèmes. Cela ne garantit pas qu'un environnement Linux dispose d'un trousseau ou d'un presse-papiers graphique.

Projet indépendant, non officiel et non affilié à l'établissement. Ne publie jamais de cookies, jetons, identifiants ou réponses contenant des données personnelles. Aucune licence open source n'est encore déclarée : dépôt public ne signifie pas licence de réutilisation.

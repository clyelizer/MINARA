# Protocole ProES : établi et à confirmer

## Wrappers JavaScript observés

`K8_Execute(fonction)` envoie un POST JSON vers `K8_api.asmx/ExecuteFonction` :
`{"_fonction": "<fonction>"}`.

`K8_Executewithparams(fonction, params)` envoie un POST JSON vers
`K8_api.asmx/ExecuteFonctionParams` :
`{"_fonction": "<fonction>", "Params": [...]}`.

Un paramètre suit la forme :
```json
{"code": "DebutAnnee", "contenu": "0", "sortie": "False"}
```

## Séquence fonctionnelle identifiée

1. `GetPage("K8PC_ETUD_Bloc_MesCoursEtNotes")`
2. `ERP_k8_retourne_idannee_activeAnneeScolaire`
3. `ERP_K8_Remplire_DropDown_SessionProgrammeNotesEtudiants` avec `DebutAnnee=0`
4. `ERP_K8_Remplire_Notes_Etudiant_isp` avec `id_InscriptionSessionProgramme=<id>`

## Limites à lever

- La requête HTTP exacte déclenchée par `GetPage` (route, méthode, paramètres, en-têtes et état de page) n'est pas établie. Le client s'arrête explicitement à cette étape.
- Les réponses réelles de sessions et notes doivent être examinées. Le parseur accepte des lignes à clés nommées et refuse de deviner les indices de tableaux anonymes.
- Le formulaire de connexion standard est une tentative générique ; il doit être comparé au flux réel du portail.

## Collecte sûre

Dans les outils développeur du navigateur, onglet Network, activer Preserve log, recharger la page des notes, puis relever la requête GetPage et les réponses des fonctions. Avant partage, supprimer cookies, Set-Cookie, Authorization, jetons CSRF, identifiants, noms, notes réelles et toute donnée personnelle. Ne jamais partager le mot de passe ni les cookies de session.

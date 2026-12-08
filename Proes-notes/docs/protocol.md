# Protocole ProES : structures observées

## 1. Réponses ASMX

Les wrappers JavaScript du portail envoient des POST JSON :

- `K8_Execute(fonction)` vers `K8_api.asmx/ExecuteFonction` avec `{"_fonction": "..."}`.
- `K8_Executewithparams(fonction, params)` vers `K8_api.asmx/ExecuteFonctionParams` avec `{"_fonction": "...", "Params": [...]}`.

Les réponses sont enveloppées dans la propriété `d`. Les fonctions étudiées retournent un objet `Konosys.Portal.ReponseList`, avec les lignes dans `data` et un champ `erreur`.

## 2. Sessions : mapping confirmé

Chaque ligne de `ReponseList.data` contient quatre valeurs :

| Index | Signification |
|---:|---|
| 0 | Identifiant session de programme |
| 1 | Libellé |
| 2 | Indicateur actif (`True` / `False`) |
| 3 | Identifiant d'inscription transmis à la fonction de notes |

Exemple anonymisé :
```json
["2574", "INGENIEUR_CENTRALIEN - 2A_CI_26_27", "True", "60193"]
```

La fonction de notes reçoit le champ d'index 3 sous le paramètre `id_InscriptionSessionProgramme`.

## 3. Notes : structure à 13 colonnes

Les réponses de notes ont des lignes de 13 valeurs. Le HTML renvoyé par `GetPage` expose les colonnes affichées : session, cursus, module, année d'étude, groupe TD, moyenne module, ECTS et action.

| Index | Champ interne | Interprétation |
|---:|---|---|
| 0 | `element_id` | Identifiant de l'élément |
| 1 | `programme_session` | Session de programme |
| 2 | `module` | Libellé du module |
| 3 | `study_year` | Année d'étude |
| 4 | `td_group` | Groupe TD |
| 5 | `note_cc` | Mapping provisoire, à vérifier dans le JS |
| 6 | `not_counted_status` | Valeur observée « Non / No » |
| 7 | `note_partiel` | Mapping provisoire, à vérifier dans le JS |
| 8 | `module_average` | Colonne « Moyenne module » selon le HTML |
| 9 | `field_9_unconfirmed` | Conservé sans interprétation |
| 10 | `ects` | Crédits ECTS |
| 11 | `curriculum_code` | Code cursus |
| 12 | `curriculum_label` | Libellé cursus affiché |

Les positions 5, 6, 7 et 9 restent à confirmer avec le code JavaScript qui construit les lignes et les détails. Le programme garde les valeurs brutes et identifie explicitement le champ 9 comme inconnu au lieu de lui attribuer une signification non démontrée.

## 4. Réponse GetPage

La réponse fournie est un objet `Konosys.Portal.ReponsePage` contenant notamment :

- `blocs` : identifie `K8PC_ETUD_Bloc_MesCoursEtNotes` ;
- `droits` : droits d'accès du bloc ;
- `dicos` : dictionnaire des libellés français ;
- `DivsModel` : HTML du bloc, du tableau et de la fenêtre de détail ;
- `LibrairiesCSS` et `LibrairiesJS` : ressources mentionnées par la page.

Le HTML confirme les 8 colonnes visibles et révèle les libellés des colonnes de notes masquées dans le tableau.

## 5. Ce qui manque encore pour exécuter le client Python

Le corps de réponse de `GetPage` est maintenant connu, mais la requête qui l'obtient ne l'est pas encore : URL, méthode HTTP, payload et en-têtes. Il faut relever cette requête dans Network.

Il faut également retrouver le gestionnaire JavaScript de l'action « Détail » pour confirmer les champs de notes 5, 6, 7 et 9 et savoir si une autre fonction API fournit les évaluations CC/partiel détaillées.

### Collecte réseau

Dans les outils développeur du navigateur, onglet Network, activer Preserve log, recharger la page de notes et identifier la requête dont la réponse contient `Konosys.Portal.ReponsePage`. Relever URL, méthode, payload et initiator.

Pour le détail des notes, ouvrir le détail d'un module dans le portail et repérer la requête déclenchée à ce moment-là.

Avant partage, supprimer cookies, Set-Cookie, Authorization, jetons CSRF, identifiants, notes personnelles et toute donnée privée. Ne jamais transmettre les cookies ni le mot de passe.

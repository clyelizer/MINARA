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

La fonction de notes reçoit le champ d'index 3 sous le paramètre `id_InscriptionSessionProgramme`.

## 3. Notes : structure à 13 colonnes

Les réponses de notes ont des lignes de 13 valeurs. Le HTML renvoyé par `GetPage` expose les colonnes affichées : session, cursus, module, année d'étude, groupe TD, moyenne module, ECTS et action.

| Index | Champ interne | Interprétation |
|---:|---|---|
| 0 | `element_id` | Identifiant transmis au détail comme `id_inscriptioninstancemodule` |
| 1 | `programme_session` | Session de programme |
| 2 | `module` | Libellé du module |
| 3 | `study_year` | Année d'étude |
| 4 | `td_group` | Groupe TD |
| 5 | `note_cc` | Champ à confirmer par le JavaScript |
| 6 | `not_counted_status` | Champ à confirmer par le JavaScript |
| 7 | `note_partiel` | Champ à confirmer par le JavaScript |
| 8 | `module_average` | Colonne « Moyenne module » selon le HTML |
| 9 | `field_9_unconfirmed` | Conservé sans interprétation |
| 10 | `ects` | Crédits ECTS |
| 11 | `curriculum_code` | Code cursus |
| 12 | `curriculum_label` | Libellé cursus |

Les champs 5, 6, 7 et 9 restent à confirmer avec le JavaScript qui construit les lignes et les détails.

## 4. Détail par module : mapping partiel confirmé

L'appel observé est :

```json
{
  "_fonction": "ERP_K8_Notes_Etudiant_Detail",
  "Params": [
    {
      "code": "id_inscriptioninstancemodule",
      "contenu": "<identifiant de l'instance module>",
      "sortie": "False"
    }
  ]
}
```

La réponse `Konosys.Portal.ReponseList` contient des lignes de 9 valeurs.

| Index | Interprétation |
|---:|---|
| 0 | Identifiant d'instance module (confirmé par le paramètre) |
| 1 | Libellé du module |
| 2 | Groupe TD |
| 3 à 8 | Champs conservés sans interprétation, à identifier dans le JavaScript |

Le mode `notes -v` déclenche cette fonction pour chaque ligne de module et affiche les neuf champs. Les intitulés des champs 3 à 8 ne sont volontairement pas devinés.

## 5. Réponse GetPage

La réponse fournie est un objet `Konosys.Portal.ReponsePage` contenant notamment :

- `blocs` : identifie `K8PC_ETUD_Bloc_MesCoursEtNotes` ;
- `droits` : droits d'accès du bloc ;
- `dicos` : dictionnaire des libellés français ;
- `DivsModel` : HTML du bloc, du tableau et de la fenêtre de détail ;
- `LibrairiesCSS` et `LibrairiesJS` : ressources mentionnées par la page.

Cette réponse a déjà été transmise dans l'échange. Il n'est pas nécessaire de rechercher littéralement le texte `Konosys.Portal.ReponsePage` dans la liste Network. Ce qu'il reste à retrouver est la requête HTTP qui a produit cette réponse : URL, méthode, payload et initiator.

## 6. Collecte réseau encore nécessaire

Dans DevTools > Network :
1. Effacer les requêtes puis recharger la page des notes.
2. Garder le filtre sur All ou Fetch/XHR et repérer la réponse contenant `K8PC_ETUD_Bloc_MesCoursEtNotes` ou le HTML reçu.
3. Ouvrir la requête et relever **Request URL**, **Request Method**, **Payload** et **Initiator**.
4. Cliquer sur le détail d'un module et relever son Initiator pour retrouver le JavaScript qui exploite les neuf champs.

Si la requête de page reste difficile à isoler, passer dans Sources et faire une recherche globale (`Ctrl+Shift+F`) sur `GetPage`, puis examiner son implémentation et l'appel réseau qu'elle déclenche.

Avant partage, supprimer cookies, Set-Cookie, Authorization, jetons CSRF, identifiants, notes personnelles et toute donnée privée. Ne jamais transmettre les cookies ni le mot de passe.

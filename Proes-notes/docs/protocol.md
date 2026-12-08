# Protocole ProES : structures observées

## 1. Réponses ASMX

Le portail envoie des POST JSON avec le type de contenu application/json; charset=utf-8.

- GetPage(page) vers K8_api.asmx/GetPage avec {"page": "K8PC_ETUD_Bloc_MesCoursEtNotes"}.
- K8_Execute(fonction) vers K8_api.asmx/ExecuteFonction avec {"_fonction": "..."}.
- K8_Executewithparams(fonction, params) vers K8_api.asmx/ExecuteFonctionParams avec {"_fonction": "...", "Params": [...]}.

Les réponses sont enveloppées dans la propriété d. Les fonctions de consultation étudiées retournent un objet Konosys.Portal.ReponseList, avec les lignes dans data et un champ erreur. GetPage retourne un objet Konosys.Portal.ReponsePage.

## 2. Chargement du bloc de notes : confirmé

Le wrapper JavaScript Konosys_ChargePage(l_page) exécute :

~~~javascript
$.ajax({
    type: "POST",
    url: K8_Proprietes.webpath + "K8_api.asmx/GetPage",
    data: JSON.stringify({ page: l_page }),
    contentType: "application/json; charset=utf-8"
});
~~~

Pour le bloc étudiant, l_page vaut K8PC_ETUD_Bloc_MesCoursEtNotes. La réponse contient notamment :

- blocs : liste des blocs, dont K8PC_ETUD_Bloc_MesCoursEtNotes ;
- droits : droits d'accès ;
- dicos : dictionnaire des libellés ;
- DivsModel : HTML du tableau et de la fenêtre de détail ;
- LibrairiesCSS et LibrairiesJS : ressources nécessaires au rendu navigateur.

Le client Python appelle désormais cet endpoint et vérifie la structure de la réponse. Il ne réinjecte pas les ressources HTML/CSS/JavaScript dans un navigateur : il exploite directement les endpoints de données, dont les noms et paramètres ont été observés séparément.

## 3. Sessions : mapping confirmé

Chaque ligne de ReponseList.data contient quatre valeurs :

| Index | Signification |
|---:|---|
| 0 | Identifiant session de programme |
| 1 | Libellé |
| 2 | Indicateur actif (True / False) |
| 3 | Identifiant d'inscription transmis à la fonction de notes |

La fonction de notes reçoit le champ d'index 3 sous le paramètre id_InscriptionSessionProgramme.

## 4. Notes : structure à 13 colonnes

Les réponses de notes ont des lignes de 13 valeurs. Le HTML renvoyé par GetPage expose les colonnes affichées : session, cursus, module, année d'étude, groupe TD, moyenne module, ECTS et action.

| Index | Champ interne | Interprétation |
|---:|---|---|
| 0 | element_id | Identifiant transmis au détail comme id_inscriptioninstancemodule |
| 1 | programme_session | Session de programme |
| 2 | module | Libellé du module |
| 3 | study_year | Année d'étude |
| 4 | td_group | Groupe TD |
| 5 | note_cc | Champ à confirmer par le JavaScript du bloc |
| 6 | not_counted_status | Champ à confirmer par le JavaScript du bloc |
| 7 | note_partiel | Champ à confirmer par le JavaScript du bloc |
| 8 | module_average | Colonne « Moyenne module » selon le HTML |
| 9 | field_9_unconfirmed | Conservé sans interprétation |
| 10 | ects | Crédits ECTS |
| 11 | curriculum_code | Code cursus |
| 12 | curriculum_label | Libellé cursus |

Les champs 5, 6, 7 et 9 restent à confirmer en retrouvant le JavaScript spécifique au bloc qui construit le tableau.

## 5. Détail par module : mapping partiel confirmé

L'appel observé est :

~~~json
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
~~~

La réponse Konosys.Portal.ReponseList contient des lignes de 9 valeurs.

| Index | Interprétation |
|---:|---|
| 0 | Identifiant d'instance module (confirmé par le paramètre) |
| 1 | Libellé du module |
| 2 | Groupe TD |
| 3 à 8 | Champs conservés sans interprétation, à identifier dans le JavaScript |

Le mode notes -v déclenche cette fonction pour chaque ligne de module et affiche les neuf champs. Les intitulés des champs 3 à 8 ne sont volontairement pas devinés.

## 6. Analyse JavaScript restant à effectuer

Le code transmis confirme le wrapper générique GetPage, mais ne contient pas l'implémentation spécifique du bloc étudiant. Pour identifier les champs de notes 5, 6, 7 et 9 ainsi que les colonnes de détail 3 à 8, rechercher dans DevTools > Sources (Ctrl+Shift+F) :

- Konosys_Bloc_K8PC_ETUD_Bloc_MesCoursEtNotes
- ERP_K8_Remplire_Notes_Etudiant_isp
- ERP_K8_Notes_Etudiant_Detail

Il faut retrouver le JavaScript qui reçoit les tableaux et affecte leurs index à des propriétés ou cellules HTML. Le fichier spécifique au bloc est probablement chargé dynamiquement par Konosys_ChargePage à partir du nom présent dans blocs.

Avant tout partage, supprimer cookies, Set-Cookie, Authorization, jetons CSRF, identifiants, notes personnelles et toute donnée privée. Ne jamais transmettre les cookies ni le mot de passe.

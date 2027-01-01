<div align="center">

<img src="public/icone-192.png" width="96" alt="Icône de NekaLycee">

# NekaLycee

**Les cours, les exercices et les sujets du lycée malien, sur le téléphone, même sans connexion.**

10e · 11e · Terminale. Une initiative [Minara](../../README.md).

![État](https://img.shields.io/badge/version-0.9.0-2554e8) ![Statut](https://img.shields.io/badge/statut-en%20d%C3%A9veloppement-d9822b) ![PWA](https://img.shields.io/badge/PWA-hors%20connexion-1f7a4d) ![Stack](https://img.shields.io/badge/React%20%2B%20TypeScript-Vite-444)

<img src="docs/captures/accueil.png" width="240" alt="Accueil d'un élève de Terminale Sciences expérimentales">&nbsp;
<img src="docs/captures/lecon_formules.png" width="240" alt="Une leçon de mathématiques avec ses formules">&nbsp;
<img src="docs/captures/quiz_reponse.png" width="240" alt="Une question de quiz corrigée">

</div>

> [!IMPORTANT]
> Les cours, exercices, quiz et sujets rédigés par NekaLycee sont des **brouillons qu'aucun enseignant n'a encore relus**. L'application le rappelle sur les contenus concernés. Le programme officiel reste à obtenir : les listes de chapitres sont provisoires.

## Sommaire

[Pourquoi](#pourquoi) · [Ce que fait l'application](#ce-que-fait-lapplication) · [Équipe et rôles](#équipe-et-rôles) · [Le contenu en chiffres](#le-contenu-en-chiffres) · [Ce qui manque encore](#ce-qui-manque-encore) · [Lancer le projet](#lancer-le-projet) · [Architecture](#architecture) · [Ajouter du contenu](#ajouter-du-contenu) · [Règles](#règles)

## Pourquoi

« NekaLycee » veut dire « mon lycée » en bambara. L'idée : réunir au même endroit ce qu'un lycéen cherche un peu partout, rangé par **classe**, par **matière** et par **chapitre**.

- **Gratuite**, sans publicité ni traceur.
- **Sans compte** pour lire, s'entraîner et télécharger.
- **Pensée pour le téléphone** : elle s'installe comme une application et garde les cours ouverts hors connexion.
- **Les données de l'élève restent sur son appareil** : classe, progression, notes et réponses.

## Ce que fait l'application

### Des cours rangés par chapitre

On choisit sa classe une fois, puis on descend de la matière au chapitre. Chaque chapitre réunit ses leçons, ses exercices, ses sujets et ses vidéos.

<p align="center">
<img src="docs/captures/matiere.png" width="260" alt="Les chapitres de mathématiques">&nbsp;
<img src="docs/captures/chapitre.png" width="260" alt="Les leçons du chapitre sur les nombres complexes">&nbsp;
<img src="docs/captures/lecon_sombre.png" width="260" alt="Une leçon en thème sombre">
</p>

Les leçons contiennent des définitions, des points à retenir, des méthodes et des formules mathématiques lisibles hors connexion. Un thème sombre est disponible.

### Des exercices corrigés et des quiz

L'élève cherche d'abord, puis ouvre le corrigé. Les quiz donnent la réponse et son explication question par question.

<p align="center">
<img src="docs/captures/exercice_corrige.png" width="260" alt="Un exercice et son corrigé déplié">&nbsp;
<img src="docs/captures/quiz_reponse.png" width="260" alt="Une réponse de quiz expliquée">
</p>

### Les sujets du bac

Les énoncés recopiés depuis [BKalan](https://www.bkalan.ml) se lisent directement dans l'application, avec un corrigé question par question. On peut aussi composer en temps limité, puis comparer sa copie au corrigé. Les corrigés sont écrits par NekaLycee et **ne sont pas encore relus par un enseignant**.

<p align="center">
<img src="docs/captures/examens.png" width="260" alt="L'écran Examens">&nbsp;
<img src="docs/captures/sujet_bac.png" width="260" alt="Un sujet du bac 2026 de mathématiques">
</p>

### Bibliothèque et palmarès

La bibliothèque classe les cours et les sujets, avec une recherche et des filtres. Le palmarès permet de consulter et de comparer des lycées : **les lycées et les chiffres affichés sont fictifs**, en attendant des données officielles.

<p align="center">
<img src="docs/captures/bibliotheque.png" width="260" alt="La bibliothèque">&nbsp;
<img src="docs/captures/palmares.png" width="260" alt="Le palmarès, avec des données de démonstration">
</p>

### Numériser son cahier

Une photo devient une page nette, puis un PDF. Les coins de la feuille sont détectés et peuvent être corrigés au doigt. Tout se passe sur le téléphone : les photos ne sont envoyées à personne.

<p align="center">
<img src="docs/captures/numeriser_vide.png" width="260" alt="L'écran Numériser">&nbsp;
<img src="docs/captures/recadrer.png" width="260" alt="Recadrage d'une feuille par ses quatre coins">&nbsp;
<img src="docs/captures/numeriser.png" width="260" alt="La page redressée">
</p>

### Et aussi

| Écran | Ce qu'on y fait |
|---|---|
| **Téléchargements** | Garder une matière ou un document pour le lire sans connexion. |
| **Mon espace** | Retrouver sa progression, ses notes et ses documents enregistrés. |

## Équipe et rôles

| Rôle | Ce qu'il peut faire |
|---|---|
| Étudiant (compte facultatif) | Lire, s'entraîner et télécharger. Aucun compte n'est nécessaire pour cela. |
| Contributeur | Uniquement ce que l'administrateur lui accorde, permission par permission : cours, exercices, examens, relecture, publication, palmarès. |
| Administrateur | Donne et retire les permissions. |

> [!NOTE]
> L'espace équipe demande un compte et la double authentification. La personne qui écrit un contenu ne peut ni le relire ni le publier.

## Le contenu en chiffres

Relevé le 29 décembre 2026 sur la version 0.9.0.

| | |
|---|---:|
| Classes et séries | 10 |
| Chapitres recensés, tous avec au moins une fiche rédigée | 159 |
| Fiches de cours et d'exercices | 1 735 |
| Exercices corrigés | 7 798 |
| Questions de quiz | 4 040 |
| Sujets à composer, avec corrigé | 268 |
| dont sujets du bac (un sujet commun à plusieurs séries compte dans chacune) | 133 |
| Liens vers des ressources externes (annales, corrigés, vidéos…) | 352 |

Les liens externes ouvrent le site d'origine et indiquent leur source. Leurs corrigés ne sont pas vérifiés par NekaLycee.

## Ce qui manque encore

- [ ] Relecture des contenus par des enseignants.
- [ ] Programmes officiels authentifiés auprès du ministère.
- [ ] Confirmation des coefficients et durées du bac (ils viennent de l'arrêté de 2014).
- [ ] Données officielles pour le palmarès.
- [ ] Vraie connexion et base en ligne : le schéma Supabase est écrit et testé en local, mais aucun projet n'est créé.

## Lancer le projet

Il faut [Node.js](https://nodejs.org) (essayé avec la version 22).

```bash
git clone https://github.com/clyelizer/MINARA.git
cd MINARA/PROJECTS/NekaLycee
npm ci
npm run dev
```

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm test` | Tests unitaires |
| `npm run recherche` | Met à jour le catalogue des liens à partir de `recherche/` |
| `npm run build` | Version installable, dans `dist/` |
| `npm run preview` | Sert la version construite |
| `node tests/e2e/parcours.mjs` | Essais dans Chrome sur `dist/` (`CHROME=/chemin/vers/chrome` si besoin) |
| `node tests/e2e/contenus.mjs` | Ajout, relecture et publication, sur une copie locale de la base seulement |
| `bash supabase/tests/executer.sh` | Schéma et règles d'accès, sur un PostgreSQL 16 local |
| `VITE_ROUTER=memoire npx vite build` | Aperçu en trois fichiers, sans serveur, dans `dist-apercu/` |

## Architecture

```mermaid
flowchart LR
  R["recherche/<br>liens relevés et preuves"] --> S["npm run recherche"]
  S --> D["src/data<br>catalogue"]
  D --> F["src/features<br>un dossier par module"]
  U["src/ui<br>composants communs"] --> F
  F <--> L[("IndexedDB<br>sur le téléphone")]
  F --> B["PWA<br>installable, hors connexion"]
  P[("Base PostgreSQL<br>leçons, exercices, quiz,<br>devoirs, sujets, images")] <--> F
```

| Dossier | Contenu |
|---|---|
| `src/data` | Classes, matières, chapitres, catalogue. `referentiel.json` est produit par `scripts/referentiel.py`. |
| `src/features` | Un dossier par module, sans dépendance entre modules. |
| `src/store` | Données de l'élève, sur l'appareil (IndexedDB). |
| `src/ui` | Composants communs. |
| `recherche` | Liens relevés, avec leur preuve. |
| [`supabase`](supabase/README.md) | Migration, données de départ et tests. |

Bâti avec React, TypeScript, Vite, KaTeX pour les formules et un service worker pour le hors connexion.

## Ajouter du contenu

Aucun contenu n'est écrit dans le code. Tout passe par `/equipe`, rubrique **Contenus** :

1. Choisir le type : leçon, exercices, quiz, devoir ou sujet d'examen.
2. Coller le texte en markdown, ou déposer un `.md` ou un `.zip` avec ses images.
3. Remplir la fiche : classes, matières, source, droit de diffuser.
4. Relire, couper ou joindre les exercices, choisir leurs chapitres, puis envoyer en relecture.
5. Une autre personne approuve le contenu et les droits, puis publie.

Un quiz s'écrit avec `- [ ]` devant un choix et `- [x]` devant la bonne réponse. `scripts/importer-documents.mjs` importe un lot entier en brouillon.

**Vous êtes enseignant ?** La relecture des brouillons est l'aide la plus utile aujourd'hui.

## Règles

- Aucun chiffre, coefficient ou programme sans source. Ce qui est inconnu s'affiche « à vérifier ».
- Aucune leçon ni aucun corrigé fabriqué : un chapitre vide affiche « Pas encore de cours ».
- Les lycées du palmarès sont fictifs tant qu'aucune donnée officielle n'est importée.

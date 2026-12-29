# MINARA

> **Minara est une initiative en cours de structuration qui développe des activités de formation, d'accompagnement et de conseil, ainsi que des solutions numériques conçues pour répondre à des besoins concrets. Son ambition est de rendre les parcours d'apprentissage et d'évolution plus lisibles, mieux accompagnés et plus faciles à concrétiser.**

*Des idées aux possibilités.*

## Fiche d'identité

| | |
| --- | --- |
| Nom | Minara |
| Nature | Initiative en cours de structuration (aucun statut juridique revendiqué à ce jour) |
| Positionnement | Formation, accompagnement, conseil et solutions numériques |
| Raison d'être | Rendre les parcours d'apprentissage et d'évolution plus lisibles, mieux accompagnés et plus faciles à concrétiser |
| Mission | Concevoir des formations, des dispositifs d'accompagnement, du conseil et des outils numériques qui aident les personnes à apprendre, progresser et décider de façon éclairée |
| Publics | Étudiants et apprenants, jeunes en orientation ou en transition, personnes qui développent leurs compétences |
| Principes | Utilité concrète, rigueur et fiabilité, progression et autonomie, accessibilité, responsabilité, amélioration continue |
| Ton | Clair, sérieux, accessible, encourageant, transparent |

**Quatre axes d'activité :** formation et ressources pédagogiques ; accompagnement et suivi ; conseil et orientation ; solutions numériques et innovation utile.

Minara est l'identité porteuse : chaque projet a son propre nom, son public et son périmètre (par exemple « Sirakoura by Minara »). Minara ne revendique ni partenariat, ni agrément, ni résultat qui ne puisse être justifié.

Fiche complète : [minara-identite/01_Identite_et_Strategie/Fiche_identite_Minara_v1.0.md](minara-identite/01_Identite_et_Strategie/Fiche_identite_Minara_v1.0.md) (version 1.0, 11/12/2026).

## Organisation du dépôt

    MINARA/
    ├── minara-identite/
    ├── minara-site/
    └── PROJECTS/
        ├── Sirakoura/
        ├── Liseuse/
        ├── Partial Captioning/
        ├── NekaLycee/
        └── WAY/
            ├── README.md
            └── learning/
                ├── README.md
                ├── chapters/
                └── assets/

## Projets

| Projet | Description | État |
| --- | --- | --- |
| [Sirakoura](PROJECTS/Sirakoura/README.md) | Application (PWA) d'information sur les admissions parallèles au Maroc : opportunités documentées, conditions, échéances. Django + PostgreSQL. | Développé, mise en ligne en préparation |
| [Liseuse](PROJECTS/Liseuse/README.md) | Liseuse de fichiers Markdown : expose un dossier sur internet avec une interface moderne, en thème sombre. | Documenté |
| [Partial Captioning](PROJECTS/Partial%20Captioning/README.md) | Sous-titres d'aide à la compréhension des vidéos en anglais : seuls les passages difficiles sont affichés. | Documenté |
| [WAY](PROJECTS/WAY/README.md) | Projet d'apprentissage et de développement autour de la vision par ordinateur et de la reconnaissance faciale. | Fondements théoriques étudiés ; évaluation et TP à réaliser |
| [NekaLycee](PROJECTS/NekaLycee/README.md) | Application (PWA) gratuite de révision pour le lycée malien (10e, 11e, Terminale) : cours, sujets, quiz, numérisation de cahiers. React + TypeScript. | En développement ; contenus à relire par des enseignants |

Chaque projet a sa propre CI dans .github/workflows/, déclenchée seulement quand son dossier change.

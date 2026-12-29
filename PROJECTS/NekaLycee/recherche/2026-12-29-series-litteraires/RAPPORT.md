# RAPPORT DE RECHERCHE VÉRIFIÉE — SUJETS ET VIDÉOS YOUTUBE MALI (NekaLycee)

**Date de vérification :** 2026-12-29  
**Périmètre strict :** TSS, TLL, TAL, 11e L, 11e SES, 11e S, 10e commune.  
**Exclusions respectées :** aucune entrée pour TSEco, TSE ni TSExp ; aucun `sujet_bac` / `bac_blanc` en 10e ou 11e ; aucune donnée nominative d'élève ; aucun fichier tiers protégé copié dans le ZIP.

## 1. Méthode de contre-vérification
- **Sujets (`sujets.json`) :** chaque URL conservée (21 sujets uniques) a été ouverte directement via navigation web et contrôlée dans le document (en-tête, classe, série, matière, année, durée/coefficient lorsque présents).
- **Vidéos YouTube (`videos.json`) :** chaque URL (26 vidéos uniques) a été re-vérifiée directement par `youtube_mcp:get_video_details`. **100 % des 26 vidéos** retournent `isPlayable: true` avec leur titre exact, leur chaîne exacte et leur durée exacte (`MM:SS`).
- **Typologie des sources :** conformité stricte à la règle 8 (`BKalan`, `MathsTICE`, `Ecoles au Mali`, `YouTube` ne sont **pas** classés `official` ; même la chaîne institutionnelle `Campus FOAD Mali MESRS` sur YouTube est classée `independent_educational` avec son affiliation MESRS précisée en `remarque`).

## 2. Synthèse chiffrée et état de couverture
- **Total sujets vérifiés :** 21 (dont 4 avec corrigé)
- **Total vidéos YouTube vérifiées (`isPlayable: true`) :** 26
- **Séries / matières `COMPLET` (≥ 3 sujets ET ≥ 3 vidéos) :** **0** — chaque couple `(serie, matiere)` est honnêtement marqué `INSUFFISANT` lorsque l'un des minimums n'est pas atteint. *Aucun lien douteux ni doublon n'a été ajouté pour gonfler artificiellement les effectifs.*

## 3. Éléments retirés ou exclus (avec motif)
- `https://edumali.ml` — inaccessible / bloqué.
- `https://www.lechaya.com/mali/subjects` — erreur de chargement côté site (« Impossible de charger cette page »).
- `https://www.youtube.com/watch?v=42eERin8URI` — contenu non malien (Ecoles au Burkina, Tle A).
- `https://m.youtube.com/watch?v=7r_KMDGZrSk` — hors périmètre (TSEco).
- `https://www.youtube.com/watch?v=6uTs0_qCl3M` — vidéo de projet scolaire (interview ethnies, hors programme d'examen).
- URLs devinées `https://mooc.barinta.org/talba{2025,2024,2023,2022,2021,2019,2018}.pdf` — refusées (non retournées littéralement par la recherche).
- Doublons inter-séries : plusieurs vidéos/sujets communs (ex. `TLL/TAL`, `TSS/TLL/TAL`, `11e SES/S/L`) n'ont été conservés qu'**une seule fois** sous leur série principale afin de garantir 0 doublon d'URL.

## 4. Manques principaux (`INSUFFISANT`)
- **11e L :** 0 sujet PDF vérifié (uniquement des cours vidéo `Campus FOAD Mali MESRS` en Philosophie et Histoire-Géographie).
- **11e SES :** 0 sujet PDF vérifié (2 vidéos vérifiées en Économie et Philosophie).
- **11e S :** 2 sujets vérifiés en Mathématiques uniquement ; 0 sujet vérifié en Physique-Chimie, SVT, Français, Anglais.
- **10e commune :** 2 sujets Mathématiques + 1 série Physique-Chimie ; 0 sujet vérifié en Biologie/SVT, Français, Anglais, Histoire-Géographie.
- **TAL / TLL / TSS :** les matières littéraires (Français, Philosophie, Histoire-Géographie, Anglais, Arts plastiques, LV2) restent sous le seuil de 3 sujets PDF + 3 vidéos chacun.
- **Textes complets :** les PDF scannés (corrigés Maths TSS/TLL 2025 sur `ecoles-mali.com`) ne permettent pas l'extraction automatique du texte interne.

## 5. Limites connues
- Les anciens noms de séries (`SS` pour `TSS`, `LL` pour `TLL`) apparaissent sur les épreuves 2015–2016.
- Des erreurs/coquilles d'origine ou OCR ont été signalées dans `remarque` pour `TSS-MATH-2016-01`, `TSS-SOC-2024-01`, `TLL-MATH-2025-01`, `TAL-MATH-2025-CORR`, `TAL-MATH-2022-CORR`, `TAL-MATH-2016-01`, `TAL-HG-2025-01`, `TAL-ANG-2014-01`, `11S-MATH-COMPO-2017`, `11S-MATH-DEVOIR-2021` et `10C-PC-EXO-2022`.

# Chapitre 01 — Fondements de la représentation numérique des images

> **Projet :** WAY — système de reconnaissance faciale destiné à envisager une authentification par le visage sur ordinateur.  
> **Nature de cette étape :** apprentissage théorique. L'évaluation et les travaux pratiques restent à réaliser.

## Objectif

Comprendre comment une information issue du monde physique — ici, la lumière provenant d'un visage — devient une image numérique qu'un programme de vision par ordinateur peut manipuler.

## 1. Nature des signaux et des informations

- Le monde physique produit des phénomènes continus, par exemple les variations de pression acoustique ou l'intensité lumineuse.
- Un **signal** représente l'évolution d'une grandeur physique en fonction d'une ou plusieurs variables.
- Un signal analogique est continu en temps et en amplitude ; un signal numérique repose sur des valeurs discrètes et codées.
- La représentation numérique suppose notamment une acquisition, un échantillonnage et une quantification.
- Les systèmes numériques utilisent des états logiques représentés par des bits.

**Lien avec WAY :** le visage est une scène physique. La caméra ne transmet pas directement « un visage » au modèle : elle mesure de la lumière et le système transforme ces mesures en données.

## 2. Échantillonnage

L'échantillonnage consiste à relever un signal à des instants discrets.

\[
x[n] = x(nT_e), \qquad f_e = \frac{1}{T_e}
\]

- \(T_e\) : période d'échantillonnage.
- \(f_e\) : fréquence d'échantillonnage.
- \(f_{max}\) : fréquence maximale présente dans un signal limité en bande.

Dans le cadre idéal d'un signal limité en bande et d'une reconstruction appropriée, le théorème de Nyquist-Shannon impose :

\[
f_e > 2f_{max}
\]

Un filtrage anti-repliement est nécessaire en pratique avant l'échantillonnage. Si la fréquence est insuffisante, l'aliasing (repliement spectral) peut rendre les composantes fréquentielles ambiguës.

**Lien avec WAY :** une vidéo est une succession d'images capturées à des instants distincts. La fréquence d'images décrit l'échantillonnage temporel de la scène ; la grille du capteur décrit sa discrétisation spatiale.

## 3. Représentation numérique des images

Une image matricielle est organisée comme une grille de pixels.

- Dimensions : largeur \(W\), hauteur \(H\).
- Nombre total de pixels : \(N = W \times H\).
- Image binaire : généralement un bit par pixel.
- Image en niveaux de gris : souvent 8 bits, soit 256 niveaux d'intensité.
- Image RGB : trois composantes (rouge, vert, bleu) par pixel ; avec 8 bits par canal, 24 bits par pixel.
- Une image RGBA ajoute un canal alpha lié à la transparence.

Les espaces RGB, BGR, HSV et YCrCb décrivent les couleurs selon des organisations différentes. BGR utilise les mêmes composantes que RGB mais dans un ordre différent. OpenCV renvoie couramment les images couleur dans l'ordre BGR avec sa fonction de lecture standard.

Exemple : la structure (480, 640, 3) signifie 480 lignes, 640 colonnes et 3 canaux.

Taille théorique d'une image non compressée :

\[
T_{octets} = \frac{W \times H \times C \times b}{8}
\]

où \(C\) est le nombre de canaux et \(b\) le nombre de bits par canal.

**Lien avec WAY :** le modèle de reconnaissance faciale reçoit une représentation numérique de l'image, généralement après une étape de préparation adaptée à ses entrées.

## 4. Acquisition numérique des images

La chaîne simplifiée d'acquisition est :

1. La lumière provenant de la scène traverse l'objectif.
2. L'objectif concentre la lumière sur le capteur.
3. Les photosites du capteur convertissent la lumière reçue en signaux électriques.
4. Un convertisseur analogique-numérique (ADC) transforme les mesures analogiques en valeurs numériques.
5. Des traitements peuvent être appliqués pour produire l'image finale.

Dans de nombreux capteurs couleur, une matrice de filtres (souvent Bayer) fait que chaque photosite mesure principalement une composante colorée. Le dématriçage estime ensuite les composantes manquantes pour reconstruire une image couleur.

Un processeur de traitement d'image (ISP) peut effectuer notamment la balance des blancs, la réduction du bruit et la correction des couleurs.

**Lien avec WAY :** avec une webcam et OpenCV, le programme récupère généralement une image déjà décodée et traitée par la chaîne caméra/système. Il ne manipule pas directement les photons ou les signaux électriques du capteur.

## 5. Formats et stockage des images

Il faut distinguer la matrice de pixels présente en mémoire du fichier qui encode l'image sur un support de stockage.

- **JPEG :** compression généralement avec perte ; une partie de l'information est supprimée pour réduire la taille.
- **PNG :** compression sans perte ; après décodage, les valeurs de pixels sont conservées exactement.
- **BMP :** format bitmap pouvant stocker les pixels sans compression ou avec des variantes de compression.
- **RAW :** famille de formats contenant des données issues du capteur, généralement avant une grande partie des traitements de développement de l'image.

Deux grandes familles de compression :

- **Lossy (avec perte) :** le décodage ne restitue pas exactement les données initiales.
- **Lossless (sans perte) :** les données originales sont récupérées exactement après décompression.

La taille d'un fichier compressé dépend du contenu de l'image, du format et des paramètres de compression ; elle ne se déduit pas uniquement des dimensions.

**Lien avec WAY :** la webcam peut fournir directement des images décodées en mémoire. Il n'est pas nécessaire de conserver systématiquement les données RAW pour une première chaîne de reconnaissance faciale. Le choix du format dépendra des besoins de qualité, de stockage et de traitement.

## Synthèse — chaîne complète

Scène réelle → lumière → objectif → capteur → conversion et traitement → image numérique → prétraitement → modèle.

Ce chapitre établit les bases nécessaires pour comprendre les données manipulées par un système de vision par ordinateur. Il ne constitue pas encore une implémentation de la reconnaissance faciale.

## État d'avancement

| Élément | État |
|---|---|
| Étude théorique des cinq points | Couverte |
| Évaluation du chapitre | À réaliser |
| TP1 — Charger une image et examiner sa structure matricielle | À réaliser |
| TP2 — Capturer une image depuis la caméra | À réaliser |
| TP3 — Conversion en niveaux de gris | À réaliser |
| TP4 — Implémenter plusieurs filtres | À réaliser |
| TP5 — Comparer les images originales et transformées | À réaliser |
| TP6 — Étudier l'influence de l'éclairage | À réaliser |
| Mini-projet — Image Processing Laboratory | À réaliser |

## Suite prévue

L'évaluation théorique et les travaux pratiques permettront de vérifier et d'appliquer les notions. Le mini-projet **Image Processing Laboratory** servira de livrable pratique pour la capture, la transformation et l'analyse d'images issues d'une caméra.

---

*Journal d'apprentissage WAY — chapitre 01. Les prochaines mises à jour distingueront explicitement les notions étudiées, les exercices réalisés et les résultats effectivement validés.*

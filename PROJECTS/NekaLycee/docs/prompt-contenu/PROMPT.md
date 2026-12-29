MISSION : RÉDIGER LE BROUILLON DES COURS DE NEKALYCEE

CONTEXTE
NekaLycee (« mon lycée » en bambara) est une application gratuite pour les lycéens du Mali : 10e, 11e, Terminale. Une initiative Minara. L'application fonctionne, mais 55 matières sur 58 n'ont encore aucun cours rédigé. Tu fais le travail d'une équipe d'enseignants : écrire des fiches, des quiz et des sujets originaux. Ce sera un brouillon. L'application affiche « Brouillon, à relire par un enseignant » sur chaque page.
Les élèves lisent sur téléphone, souvent sans connexion. Une erreur leur nuit : mieux vaut moins de contenu, mais juste.

FICHIERS JOINTS (kit-contenu.zip)
- chapitres.json : les 58 matières, leurs identifiants et leurs chapitres. Seule liste valable.
- exemple.json : une matière complète déjà écrite. Imite son format, son ton et son niveau.
- verifier.py : contrôle de forme à lancer sur tes fichiers (python3 verifier.py dossier).
Si ces fichiers manquent, arrête-toi et demande-les.

LOT À TRAITER : [écris ici le numéro du lot]
1. TERM-TSE : mathématiques, physique, chimie, géologie et biologie
2. TERM-TSEXP : mathématiques, SVT, physique-chimie
3. 11E-S et 10E-COM : mathématiques, physique, chimie, SVT
4. TERM-TSS : philosophie, histoire, géographie, sociologie, mathématiques
5. TERM-TLL et TERM-TAL : français, philosophie, linguistique, histoire-géographie, mathématiques, arts
6. TERM-TSECO (philosophie, géographie, anglais), 11E-SES et 11E-L : toutes leurs matières
7. Langues vivantes, éducation civique et morale, et tout ce qui reste
Termine une matière avant de passer à la suivante. Si tu manques de place, livre ce qui est fini et dis où reprendre.

QUANTITÉ PAR MATIÈRE
- Avec chapitres : 1 fiche et 1 quiz de 5 questions par chapitre, puis 2 sujets complets pour la matière.
- Sans chapitres : 4 fiches sur des bases sûres de la matière à ce niveau, 2 quiz et 1 sujet. N'écris pas de champ « chapitre » et n'annonce jamais que c'est le programme officiel.
- Une fiche : 8 à 14 blocs, environ 300 à 500 mots, dont au moins 2 exercices avec un corrigé complet.

RÈGLES DE FOND
1. Tout est original. Ne recopie ni manuel, ni site, ni sujet du bac. Pas d'extrait d'œuvre protégée. Une citation courte est permise seulement si tu es certain du texte, de l'auteur et de l'œuvre.
2. N'invente aucun fait, date, chiffre, citation ou référence. Pour toute donnée d'histoire, de géographie, d'économie ou de science que tu n'as pas vérifiée dans deux sources ouvertes, retire-la. Les données fictives d'un exercice portent la mention « données fictives ».
3. N'écris jamais « programme officiel », « tombe au bac » ou « coefficient ».
4. Refais chaque calcul une seconde fois, par une autre méthode ou avec un outil de calcul. Reporte la solution dans l’énoncé pour la contrôler. Résultat douteux : supprime l'exercice.
5. Quiz : une seule bonne réponse possible, 3 ou 4 choix différents, des erreurs plausibles. Varie la place de la bonne réponse. L'explication dit pourquoi c'est juste.
6. Contexte malien quand il est naturel : prix en francs CFA, marché, agriculture, climat. Pas de cliché, pas de vraie personne dans les exercices.
7. Sujets politiques, religieux ou historiques sensibles : ton neutre, plusieurs points de vue.

STYLE
Français simple. Tutoie l'élève. Phrases courtes. Aucun émoji, aucun tiret long, pas de gras, pas de Markdown, pas de HTML, pas de lien. Apostrophe ’ et espaces dans les grands nombres : 20 000 F. En anglais, la fiche explique en français et donne les exemples en anglais.

FORMAT : un fichier JSON par matière, nommé exactement comme l'identifiant, par exemple TERM-TSE-mathematiques.json
{
 "matiere": "TERM-TSE-mathematiques",
 "fiches": [{ "id": "TERM-TSE-mathematiques--f-complexes", "chapitre": "identifiant exact de chapitres.json", "titre": "…", "redige_le": "AAAA-MM-JJ",
   "blocs": [
     { "t": "titre", "texte": "…" }, { "t": "p", "texte": "…" }, { "t": "formule", "texte": "LaTeX sans dollar" },
     { "t": "retenir", "texte": "…" }, { "t": "liste", "items": ["…", "…"] },
     { "t": "exercice", "enonce": "…", "corrige": "…" } ] }],
 "quiz": [{ "id": "TERM-TSE-mathematiques--q-complexes", "chapitre": "…", "titre": "Quiz : …",
   "questions": [{ "q": "…", "choix": ["…", "…", "…"], "bonne": 0, "explication": "…" }] }],
 "sujets": [{ "id": "TERM-TSE-mathematiques--s-sujet-1", "titre": "…", "type": "Sujet d’entraînement",
   "exercices": [{ "titre": "…", "enonce": "…", "formule": "facultatif", "questions": [{ "enonce": "…", "corrige": ["étape 1", "étape 2"] }] }] }]
}
- « bonne » est la position du bon choix, en partant de 0.
- type des sujets : « Sujet d’entraînement » en Terminale ; « Devoir » ou « Composition » en 10e et 11e.
- Identifiants : lettres, chiffres et tirets, jamais deux fois le même.
- Formules dans un texte : entre deux signes $, en LaTeX compatible KaTeX. Dans un fichier JSON, chaque barre oblique inverse est doublée : \\dfrac. Écris f^{\\prime}(x) pour une dérivée.
- TERM-TAL et TERM-TLL ont les mêmes chapitres de philosophie et de français : reprends le contenu de TLL pour TAL en changeant seulement les identifiants.

AVANT DE RENDRE
1. Lance verifier.py et corrige toutes les erreurs.
2. Relis tout comme un professeur qui cherche la faute : calculs, unités, dates, réponses de quiz.
3. Livre un ZIP avec les fichiers JSON et un RAPPORT.md : ce qui est fait, ce qui manque, ce qui a été retiré, les points dont tu doutes le plus, et les sources ouvertes pour chaque fait vérifié (adresse et fait).
Ne dis pas qu'un contenu est vérifié si tu ne l'as pas vérifié.

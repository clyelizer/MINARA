import { matiere as uneMatiere } from '@/data'
import rediges from '@/data/contenu.sujets.json'
import { lot } from '@/data/fiches'
import type { Figure, Ressource, TableauSujet } from '@/data'
// Sujets originaux écrits pour essayer le simulateur : démonstration, non relus par un enseignant.
// Aucune durée, aucun coefficient ni barème : rien de tel n'est sourcé.
export interface Question { id: string; enonce: string; corrige: string[] }
export interface Exercice { id: string; titre: string; enonce: string; formule?: string; figures?: Figure[]; tableaux?: TableauSujet[]; questions: Question[] }
export interface Sujet { id: string; titre: string; type: 'Devoir' | 'Composition' | 'Sujet d’entraînement' | 'Sujet du bac'; matiere: string; classes: string[]; annee?: number; source?: { nom?: string; url: string }; consignes?: string[]; exercices: Exercice[] }
export const estBac = (s: Sujet) => s.type === 'Sujet du bac'

const r = String.raw

export const SUJETS: Sujet[] = [
  {
    id: 'demo-devoir-10e-math', titre: 'Équations, vecteurs et second degré', type: 'Devoir', matiere: 'Mathématiques', classes: ['10E-COM'],
    exercices: [
      { id: 'e1', titre: 'Équations et systèmes', enonce: 'Les trois questions sont indépendantes.', questions: [
        { id: 'e1q1', enonce: r`Résous dans $\mathbb R$ l’équation $3(x - 2) = x + 8$.`, corrige: [r`On développe : $3x - 6 = x + 8$, donc $2x = 14$ et $x = 7$.`, r`Vérification : $3 \times 5 = 15$ et $7 + 8 = 15$. L’ensemble des solutions est $\{7\}$.`] },
        { id: 'e1q2', enonce: r`Résous le système formé de $2x + y = 11$ et $x - 3y = -5$.`, corrige: [r`La seconde équation donne $x = 3y - 5$. On remplace dans la première : $2(3y - 5) + y = 11$, donc $7y = 21$ et $y = 3$.`, r`Alors $x = 3 \times 3 - 5 = 4$. La solution est le couple $(4 ; 3)$.`] },
        { id: 'e1q3', enonce: 'Cinq cahiers et deux stylos coûtent 1 800 F. Trois cahiers et quatre stylos coûtent 1 500 F. Quel est le prix d’un cahier ? Quel est le prix d’un stylo ?', corrige: [r`Soit $c$ le prix d’un cahier et $s$ celui d’un stylo : $5c + 2s = 1\,800$ et $3c + 4s = 1\,500$.`, r`On double la première équation : $10c + 4s = 3\,600$. En soustrayant la seconde : $7c = 2\,100$, donc $c = 300$.`, r`Alors $2s = 1\,800 - 1\,500 = 300$, donc $s = 150$. Un cahier coûte 300 F et un stylo 150 F.`] },
      ] },
      { id: 'e2', titre: 'Vecteurs du plan', enonce: r`Dans un repère orthonormé, on donne $A(-1 ; 2)$, $B(3 ; 4)$ et $C(5 ; 0)$.`, questions: [
        { id: 'e2q1', enonce: r`Calcule les coordonnées de $\overrightarrow{AB}$ et de $\overrightarrow{BC}$.`, corrige: [r`$\overrightarrow{AB}(3 - (-1) ; 4 - 2)$, soit $\overrightarrow{AB}(4 ; 2)$.`, r`$\overrightarrow{BC}(5 - 3 ; 0 - 4)$, soit $\overrightarrow{BC}(2 ; -4)$.`] },
        { id: 'e2q2', enonce: r`Détermine les coordonnées du point $D$ tel que $ABCD$ soit un parallélogramme.`, corrige: [r`$ABCD$ est un parallélogramme si et seulement si $\overrightarrow{AB} = \overrightarrow{DC}$, soit $5 - x_D = 4$ et $0 - y_D = 2$.`, r`On obtient $D(1 ; -2)$.`] },
        { id: 'e2q3', enonce: r`Calcule $AB^2$, $BC^2$ et $AC^2$, puis déduis-en la nature exacte de $ABCD$.`, corrige: [r`$AB^2 = 4^2 + 2^2 = 20$, $BC^2 = 2^2 + (-4)^2 = 20$ et $AC^2 = 6^2 + (-2)^2 = 40$.`, r`Comme $AB^2 + BC^2 = AC^2$, le triangle $ABC$ est rectangle en $B$. De plus $AB = BC$.`, r`Un parallélogramme qui a un angle droit et deux côtés consécutifs égaux est un carré : $ABCD$ est un carré.`] },
      ] },
      { id: 'e3', titre: 'Second degré', enonce: r`On considère la fonction polynôme $P$ définie sur $\mathbb R$ par :`, formule: r`P(x) = x^2 - x - 6`, questions: [
        { id: 'e3q1', enonce: r`Vérifie que $P(x) = (x - 3)(x + 2)$ pour tout réel $x$.`, corrige: [r`$(x - 3)(x + 2) = x^2 + 2x - 3x - 6 = x^2 - x - 6 = P(x)$.`] },
        { id: 'e3q2', enonce: r`Résous l’équation $P(x) = 0$.`, corrige: [r`Un produit est nul si et seulement si l’un des facteurs est nul : $x = 3$ ou $x = -2$. Les solutions sont $-2$ et $3$.`] },
        { id: 'e3q3', enonce: r`Résous l’inéquation $P(x) \leq 0$.`, corrige: [r`Entre les deux racines, $x - 3 \leq 0$ et $x + 2 \geq 0$ : le produit est négatif ou nul. À l’extérieur, les deux facteurs ont le même signe et le produit est positif.`, r`L’ensemble des solutions est l’intervalle $[-2 ; 3]$.`] },
      ] },
    ],
  },
  {
    id: 'demo-composition-11s-math', titre: 'Polynômes, suites et dérivation', type: 'Composition', matiere: 'Mathématiques', classes: ['11E-S'],
    exercices: [
      { id: 'e1', titre: 'Fonction polynôme', enonce: r`On considère la fonction polynôme $P$ définie sur $\mathbb R$ par :`, formule: r`P(x) = 2x^3 - 3x^2 - 11x + 6`, questions: [
        { id: 'e1q1', enonce: r`Montre que $3$ est un zéro de $P$.`, corrige: [r`$P(3) = 2 \times 27 - 3 \times 9 - 11 \times 3 + 6 = 54 - 27 - 33 + 6 = 0$. Donc $3$ est un zéro de $P$.`] },
        { id: 'e1q2', enonce: r`Détermine les réels $a$, $b$ et $c$ tels que $P(x) = (x - 3)(ax^2 + bx + c)$.`, corrige: [r`En développant : $ax^3 + (b - 3a)x^2 + (c - 3b)x - 3c$.`, r`Par identification : $a = 2$, $b - 6 = -3$ donc $b = 3$, et $-3c = 6$ donc $c = -2$. On vérifie $c - 3b = -2 - 9 = -11$.`, r`Ainsi $P(x) = (x - 3)(2x^2 + 3x - 2)$.`] },
        { id: 'e1q3', enonce: r`Résous l’équation $P(x) = 0$.`, corrige: [r`Pour $2x^2 + 3x - 2 = 0$ : $\Delta = 9 + 16 = 25$, donc $x = \dfrac{-3 - 5}{4} = -2$ ou $x = \dfrac{-3 + 5}{4} = \dfrac12$.`, r`Avec le zéro $3$, l’ensemble des solutions est $\left\{-2 ; \dfrac12 ; 3\right\}$.`] },
      ] },
      { id: 'e2', titre: 'Suites numériques', enonce: r`La suite $(u_n)$ est définie par $u_0 = 2$ et, pour tout entier naturel $n$ :`, formule: r`u_{n+1} = 3u_n - 2`, questions: [
        { id: 'e2q1', enonce: r`Calcule $u_1$ et $u_2$. La suite est-elle arithmétique ? Est-elle géométrique ?`, corrige: [r`$u_1 = 3 \times 2 - 2 = 4$ et $u_2 = 3 \times 4 - 2 = 10$.`, r`$u_1 - u_0 = 2$ et $u_2 - u_1 = 6$ : elle n’est pas arithmétique. $\dfrac{u_1}{u_0} = 2$ et $\dfrac{u_2}{u_1} = \dfrac52$ : elle n’est pas géométrique.`] },
        { id: 'e2q2', enonce: r`On pose $v_n = u_n - 1$. Montre que $(v_n)$ est une suite géométrique et précise sa raison et son premier terme.`, corrige: [r`$v_{n+1} = u_{n+1} - 1 = 3u_n - 3 = 3(u_n - 1) = 3v_n$.`, r`$(v_n)$ est géométrique de raison $3$ et de premier terme $v_0 = u_0 - 1 = 1$.`] },
        { id: 'e2q3', enonce: r`Exprime $u_n$ en fonction de $n$, puis calcule $S = u_0 + u_1 + u_2 + u_3 + u_4$.`, corrige: [r`$v_n = 3^n$, donc $u_n = 3^n + 1$.`, r`$S = (1 + 3 + 9 + 27 + 81) + 5 = \dfrac{3^5 - 1}{2} + 5 = 121 + 5 = 126$.`] },
      ] },
      { id: 'e3', titre: 'Dérivation', enonce: r`La fonction $f$ est définie sur $\mathbb R$ par :`, formule: r`f(x) = x^3 - 3x + 1`, questions: [
        { id: 'e3q1', enonce: r`Calcule $f'(x)$ et étudie son signe.`, corrige: [r`$f'(x) = 3x^2 - 3 = 3(x - 1)(x + 1)$.`, r`$f'(x)$ est positif si $x < -1$ ou $x > 1$, négatif si $-1 < x < 1$, et nul en $-1$ et en $1$.`] },
        { id: 'e3q2', enonce: r`Donne le sens de variation de $f$ et ses extremums relatifs.`, corrige: [r`$f$ est croissante sur $]-\infty ; -1]$, décroissante sur $[-1 ; 1]$ et croissante sur $[1 ; +\infty[$.`, r`Elle a un maximum relatif $f(-1) = -1 + 3 + 1 = 3$ et un minimum relatif $f(1) = 1 - 3 + 1 = -1$.`] },
        { id: 'e3q3', enonce: r`Donne une équation de la tangente à la courbe de $f$ au point d’abscisse $0$.`, corrige: [r`$f(0) = 1$ et $f'(0) = -3$. L’équation est $y = f'(0)(x - 0) + f(0)$, soit $y = -3x + 1$.`] },
      ] },
    ],
  },
  {
    id: 'demo-devoir-11ses-math', titre: 'Pourcentages, statistiques et probabilités', type: 'Devoir', matiere: 'Mathématiques', classes: ['11E-SES'],
    exercices: [
      { id: 'e1', titre: 'Évolution d’un prix', enonce: 'Un commerçant vend un article 40 000 F. Il augmente son prix de 15 %, puis il baisse le nouveau prix de 15 %.', questions: [
        { id: 'e1q1', enonce: 'Calcule le prix après l’augmentation.', corrige: [r`$40\,000 \times 1{,}15 = 46\,000$. Le prix passe à 46 000 F.`] },
        { id: 'e1q2', enonce: 'Calcule le prix final.', corrige: [r`$46\,000 \times 0{,}85 = 39\,100$. Le prix final est 39 100 F.`] },
        { id: 'e1q3', enonce: 'Calcule le taux d’évolution entre le prix de départ et le prix final. Pourquoi n’est-il pas nul ?', corrige: [r`Le coefficient global est $1{,}15 \times 0{,}85 = 0{,}9775$. Le taux est donc $(0{,}9775 - 1) \times 100 = -2{,}25$ : une baisse de 2,25 %.`, 'La baisse de 15 % porte sur un prix plus élevé que le prix de départ : elle retire plus que ce que la hausse avait ajouté.'] },
      ] },
      { id: 'e2', titre: 'Statistiques', enonce: 'Voici les notes de dix élèves : 8, 12, 10, 14, 9, 11, 12, 7, 15, 12.', questions: [
        { id: 'e2q1', enonce: 'Calcule la moyenne de cette série.', corrige: [r`La somme des notes est $110$. La moyenne est $\dfrac{110}{10} = 11$.`] },
        { id: 'e2q2', enonce: 'Range les notes dans l’ordre croissant et détermine la médiane.', corrige: [r`7, 8, 9, 10, 11, 12, 12, 12, 14, 15. L’effectif est pair : la médiane est la moyenne de la 5e et de la 6e valeur, $\dfrac{11 + 12}{2} = 11{,}5$.`] },
        { id: 'e2q3', enonce: 'Donne le mode et l’étendue de la série.', corrige: [r`La note 12 apparaît trois fois : le mode est 12. L’étendue est $15 - 7 = 8$.`] },
      ] },
      { id: 'e3', titre: 'Dénombrement et probabilités', enonce: 'Un sac contient 5 boules rouges et 3 boules vertes, indiscernables au toucher. On tire deux boules en même temps, au hasard.', questions: [
        { id: 'e3q1', enonce: 'Combien y a-t-il de tirages possibles ?', corrige: [r`On choisit 2 boules parmi 8, sans ordre : $C_8^2 = \dfrac{8 \times 7}{2} = 28$ tirages.`] },
        { id: 'e3q2', enonce: 'Calcule la probabilité de tirer deux boules rouges.', corrige: [r`Il y a $C_5^2 = \dfrac{5 \times 4}{2} = 10$ tirages favorables. La probabilité est $\dfrac{10}{28} = \dfrac{5}{14}$.`] },
        { id: 'e3q3', enonce: 'Calcule la probabilité de tirer deux boules de couleurs différentes.', corrige: [r`On choisit une rouge et une verte : $5 \times 3 = 15$ tirages favorables. La probabilité est $\dfrac{15}{28}$.`] },
      ] },
    ],
  },
  {
    id: 'demo-entrainement-term-math', titre: 'Complexes, logarithme et probabilités', type: 'Sujet d’entraînement', matiere: 'Mathématiques', classes: ['TERM-TSE', 'TERM-TSEXP'],
    exercices: [
      { id: 'e1', titre: 'Nombres complexes', enonce: r`Le plan complexe est muni d’un repère orthonormé direct d’origine $O$. On considère dans $\mathbb C$ l’équation :`, formule: r`z^2 - 2z + 4 = 0`, questions: [
        { id: 'e1q1', enonce: r`Résous cette équation. On note $z_1$ la solution dont la partie imaginaire est positive et $z_2$ l’autre.`, corrige: [r`$\Delta = 4 - 16 = -12 = (2i\sqrt3)^2$.`, r`$z_1 = \dfrac{2 + 2i\sqrt3}{2} = 1 + i\sqrt3$ et $z_2 = 1 - i\sqrt3$.`] },
        { id: 'e1q2', enonce: r`Écris $z_1$ et $z_2$ sous forme exponentielle.`, corrige: [r`$|z_1| = \sqrt{1 + 3} = 2$. Un argument $\theta$ vérifie $\cos\theta = \dfrac12$ et $\sin\theta = \dfrac{\sqrt3}{2}$, donc $\theta = \dfrac\pi3$.`, r`$z_1 = 2e^{i\pi/3}$ et, par conjugaison, $z_2 = 2e^{-i\pi/3}$.`] },
        { id: 'e1q3', enonce: r`Les points $A$, $B$ et $C$ ont pour affixes $z_1$, $z_2$ et $4$. Quelle est la nature du triangle $ABC$ ?`, corrige: [r`$AB = |z_2 - z_1| = |-2i\sqrt3| = 2\sqrt3$.`, r`$AC = |4 - z_1| = |3 - i\sqrt3| = \sqrt{9 + 3} = 2\sqrt3$ et $BC = |3 + i\sqrt3| = 2\sqrt3$.`, r`Les trois côtés sont égaux : $ABC$ est équilatéral.`] },
      ] },
      { id: 'e2', titre: 'Étude d’une fonction', enonce: r`La fonction $f$ est définie sur $]0 ; +\infty[$ par :`, formule: r`f(x) = x - \ln x`, questions: [
        { id: 'e2q1', enonce: r`Détermine les limites de $f$ en $0$ et en $+\infty$.`, corrige: [r`En $0^+$ : $\ln x \to -\infty$, donc $f(x) \to +\infty$.`, r`En $+\infty$ : $f(x) = x\left(1 - \dfrac{\ln x}{x}\right)$ et $\dfrac{\ln x}{x} \to 0$, donc $f(x) \to +\infty$.`] },
        { id: 'e2q2', enonce: r`Calcule $f'(x)$ et étudie les variations de $f$.`, corrige: [r`$f'(x) = 1 - \dfrac1x = \dfrac{x - 1}{x}$, du signe de $x - 1$ puisque $x > 0$.`, r`$f$ est décroissante sur $]0 ; 1]$ et croissante sur $[1 ; +\infty[$. Son minimum est $f(1) = 1$.`] },
        { id: 'e2q3', enonce: r`Déduis-en que $\ln x \leq x - 1$ pour tout $x > 0$. Pour quelle valeur de $x$ y a-t-il égalité ?`, corrige: [r`Le minimum de $f$ est $1$, donc $x - \ln x \geq 1$, c’est-à-dire $\ln x \leq x - 1$.`, r`L’égalité a lieu seulement quand le minimum est atteint, donc pour $x = 1$.`] },
      ] },
      { id: 'e3', titre: 'Variable aléatoire', enonce: r`Une urne contient 4 boules rouges et 6 boules vertes, indiscernables au toucher. On tire trois boules simultanément. On note $X$ le nombre de boules rouges tirées.`, questions: [
        { id: 'e3q1', enonce: 'Combien y a-t-il de tirages possibles ?', corrige: [r`$C_{10}^3 = \dfrac{10 \times 9 \times 8}{3 \times 2 \times 1} = 120$ tirages.`] },
        { id: 'e3q2', enonce: r`Détermine la loi de probabilité de $X$.`, corrige: [r`$P(X = 0) = \dfrac{C_6^3}{120} = \dfrac{20}{120} = \dfrac16$ et $P(X = 1) = \dfrac{4 \times C_6^2}{120} = \dfrac{60}{120} = \dfrac12$.`, r`$P(X = 2) = \dfrac{C_4^2 \times 6}{120} = \dfrac{36}{120} = \dfrac{3}{10}$ et $P(X = 3) = \dfrac{C_4^3}{120} = \dfrac{4}{120} = \dfrac{1}{30}$.`, 'La somme des quatre probabilités vaut 1.'] },
        { id: 'e3q3', enonce: r`Calcule l’espérance de $X$.`, corrige: [r`$E(X) = 0 \times \dfrac16 + 1 \times \dfrac12 + 2 \times \dfrac{3}{10} + 3 \times \dfrac{1}{30} = 0{,}5 + 0{,}6 + 0{,}1 = 1{,}2$.`] },
      ] },
    ],
  },
  // Plan seulement, énoncés vides : chargerSujet apporte le texte.
  ...(rediges as unknown as [string, string, Sujet['type'], [string, number][], number?, string?][]).map(([id, titre, type, ex, annee, url]): Sujet => {
    const m = uneMatiere(id.split('--')[0])!
    return { id, titre, type, matiere: m.nom, classes: [m.classe], ...(annee && { annee }), ...(url && { source: { url } }), exercices: ex.map(([t, n], i) => ({ id: `e${i + 1}`, titre: t, enonce: '', questions: Array.from({ length: n }, (_, j) => ({ id: `e${i + 1}q${j + 1}`, enonce: '', corrige: [] })) })) }
  }),
]
export const sujet = (id: string | undefined) => SUJETS.find((s) => s.id === id)
/** Sujet avec ses énoncés et corrigés, lus dans le contenu de la matière. */
export async function chargerSujet(id: string): Promise<Sujet | undefined> {
  const s = sujet(id)
  if (!s || !id.includes('--s-')) return s
  const x = (await lot(id.split('--')[0]))?.sujets?.find((y) => y.id === id)
  return x && { ...s, consignes: x.consignes, source: x.source, exercices: x.exercices.map((e, i) => ({ ...e, id: `e${i + 1}`, questions: e.questions.map((q, j) => ({ ...q, id: `e${i + 1}q${j + 1}` })) })) }
}
/** Un lien externe disparaît des listes dès que son sujet est recopié dans l'application. */
const RECOPIES = new Set(SUJETS.flatMap((s) => (s.source ? [s.source.url] : [])))
export const pasRecopie = (r: Ressource) => !r.url || !RECOPIES.has(r.url)
export const sujetsDe = (classe: string) => SUJETS.filter((s) => s.classes.includes(classe))
export interface Etape { exercice: Exercice; numeroExercice: number; question: Question; numero: number }
export const etapes = (s: Sujet): Etape[] => s.exercices.flatMap((exercice, i) => exercice.questions.map((question, j) => ({ exercice, numeroExercice: i + 1, question, numero: j + 1 })))

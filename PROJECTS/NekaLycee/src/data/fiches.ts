import type { Fiche, Lot } from './types'
// Fiches de démonstration rédigées pour essayer le lecteur. Elles n'ont pas été relues par un enseignant.
const r = String.raw
export const FICHES: Fiche[] = [
  { id: 'fiche-vecteurs', ressource: 'demo-vecteurs', titre: 'Vecteurs du plan : l’essentiel', blocs: [
    { t: 'titre', texte: 'Coordonnées d’un vecteur' },
    { t: 'p', texte: r`Dans un repère, si $A(x_A ; y_A)$ et $B(x_B ; y_B)$, alors le vecteur $\overrightarrow{AB}$ a pour coordonnées :` },
    { t: 'formule', texte: r`\overrightarrow{AB}\begin{pmatrix} x_B - x_A \\ y_B - y_A \end{pmatrix}` },
    { t: 'titre', texte: 'Vecteurs colinéaires' },
    { t: 'p', texte: r`Deux vecteurs $\vec u(x ; y)$ et $\vec v(x' ; y')$ sont colinéaires si et seulement si $xy' - x'y = 0$.` },
    { t: 'retenir', texte: r`Trois points $A$, $B$ et $C$ sont alignés si et seulement si $\overrightarrow{AB}$ et $\overrightarrow{AC}$ sont colinéaires.` },
    { t: 'titre', texte: 'Pour t’entraîner' },
    { t: 'exercice', enonce: r`On donne $A(1 ; 2)$, $B(3 ; 5)$ et $C(7 ; 11)$. Les points sont-ils alignés ?`, corrige: r`$\overrightarrow{AB}(2 ; 3)$ et $\overrightarrow{AC}(6 ; 9)$. On calcule $2 \times 9 - 6 \times 3 = 18 - 18 = 0$. Les vecteurs sont colinéaires, donc les points sont alignés.` },
  ] },
  { id: 'fiche-suites', ressource: 'demo-suites', titre: 'Suites arithmétiques et géométriques : l’essentiel', blocs: [
    { t: 'titre', texte: 'Suite arithmétique' },
    { t: 'p', texte: r`On passe d’un terme au suivant en ajoutant toujours le même nombre $r$, la raison : $u_{n+1} = u_n + r$.` },
    { t: 'formule', texte: r`u_n = u_0 + n\,r` },
    { t: 'titre', texte: 'Suite géométrique' },
    { t: 'p', texte: r`On passe d’un terme au suivant en multipliant toujours par le même nombre $q$ : $u_{n+1} = q\,u_n$.` },
    { t: 'formule', texte: r`u_n = u_0 \, q^n` },
    { t: 'retenir', texte: r`Si $q \neq 1$, la somme $u_0 + u_1 + \dots + u_n$ vaut $u_0 \, \dfrac{1 - q^{n+1}}{1 - q}$. L’exposant est le nombre de termes.` },
    { t: 'exercice', enonce: r`Une suite géométrique a pour premier terme $u_0 = 5$ et pour raison $2$. Calcule $u_4$ et la somme des cinq premiers termes.`, corrige: r`$u_4 = 5 \times 2^4 = 80$. La somme vaut $5 \times \dfrac{1 - 2^5}{1 - 2} = 5 \times 31 = 155$.` },
  ] },
  { id: 'fiche-pourcentages', ressource: 'demo-pourcentages', titre: 'Pourcentages : l’essentiel', blocs: [
    { t: 'titre', texte: 'Coefficient multiplicateur' },
    { t: 'p', texte: r`Augmenter de $t\,\%$ revient à multiplier par $1 + \dfrac{t}{100}$. Diminuer de $t\,\%$ revient à multiplier par $1 - \dfrac{t}{100}$.` },
    { t: 'titre', texte: 'Taux d’évolution' },
    { t: 'formule', texte: r`t = \frac{V_{\text{finale}} - V_{\text{initiale}}}{V_{\text{initiale}}} \times 100` },
    { t: 'retenir', texte: 'Deux évolutions successives ne s’additionnent pas : on multiplie les coefficients.' },
    { t: 'exercice', enonce: r`Un sac de riz coûte 20 000 F. Son prix augmente de 10 %, puis baisse de 10 %. Quel est le prix final ?`, corrige: r`$20\,000 \times 1{,}10 \times 0{,}90 = 19\,800$. Le prix final est 19 800 F : il n’est pas revenu à 20 000 F.` },
  ] },
  { id: 'fiche-complexes', ressource: 'demo-complexes', titre: 'Nombres complexes : l’essentiel', blocs: [
    { t: 'titre', texte: 'Forme algébrique' },
    { t: 'p', texte: r`Tout nombre complexe s’écrit $z = a + ib$, avec $a$ et $b$ réels et $i^2 = -1$. Son conjugué est $\bar z = a - ib$.` },
    { t: 'formule', texte: r`|z| = \sqrt{a^2 + b^2} \qquad z\bar z = |z|^2` },
    { t: 'titre', texte: 'Forme trigonométrique' },
    { t: 'p', texte: r`Pour $z \neq 0$, si $\theta$ est un argument de $z$, alors :` },
    { t: 'formule', texte: r`z = |z|(\cos\theta + i\sin\theta) = |z|\,e^{i\theta}` },
    { t: 'retenir', texte: 'Dans un produit, les modules se multiplient et les arguments s’ajoutent.' },
    { t: 'exercice', enonce: r`Écris $z = 1 + i\sqrt 3$ sous forme exponentielle, puis calcule $z^3$.`, corrige: r`$|z| = \sqrt{1 + 3} = 2$, $\cos\theta = \dfrac12$ et $\sin\theta = \dfrac{\sqrt3}{2}$, donc $\theta = \dfrac{\pi}{3}$ et $z = 2e^{i\pi/3}$. Alors $z^3 = 8e^{i\pi} = -8$.` },
  ] },
]

const LOTS = import.meta.glob<{ default: Lot }>('../../contenu/*.json')
/** Contenu d'une matière, chargé seulement quand on l'ouvre. */
export async function lot(matiere: string): Promise<Lot | undefined> {
  return (await LOTS[`../../contenu/${matiere}.json`]?.())?.default
}
/** Les identifiants des fiches commencent par celui de la matière, suivi de « --f- ». */
export async function chargerFiche(id: string | undefined): Promise<Fiche | undefined> {
  if (!id) return undefined
  const directe = FICHES.find((x) => x.id === id)
  if (directe) return directe
  const f = (await lot(id.split('--')[0]))?.fiches.find((x) => x.id === id)
  return f && { ...f, ressource: `r-${f.id}` }
}

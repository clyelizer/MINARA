// Découpe un markdown en exercices, sans jamais réécrire le texte. Même règle que corpus/moteur/decoupe.py (version 1.2) :
// tests/decoupe.cas.json, produit par la version Python, vérifie que les deux donnent le même résultat. Toute correction se fait des deux côtés.
export const MOTEUR = '1.2'
export type Methode = 'titres' | 'questions' | 'parties' | 'numeros' | 'aucune' | 'entier'
export interface Coupe { numero: number; libelle: string; debut: number; fin: number; mots: number; epreuve: number }
export interface Decoupe { lignes: string[]; methode: Methode; alertes: string[]; exercices: Coupe[] }

const ROM: Record<string, number> = Object.fromEntries('I II III IV V VI VII VIII IX X XI XII XIII XIV XV'.split(' ').map((r, i) => [r, i + 1]))
const MOT: Record<string, number> = { premier: 1, première: 1, deuxième: 2, deuxieme: 2, second: 2, seconde: 2, troisième: 3, troisieme: 3, quatrième: 4, quatrieme: 4, cinquième: 5, cinquieme: 5 }
const DEB = String.raw`^[#*_\s$>\-•]*(?:\\(?:text|textbf|mathbf|underline|bf)\s*\{+)*[\s*_]*`, FIN = String.raw`(?![\p{L}\p{N}_])`
const r = (s: string, f = 'iu') => new RegExp(s, f)
const EXO = r(DEB + String.raw`(exercices?|probl[èe]mes?|exercise|problem)${FIN}[\s*_:.\-–]*(?:n\s*[°ºo]\s*)?[\s*_:.\-–]*(\d{1,3}|[IVX]{1,5}|[A-F])?(?![A-Za-zÀ-ÿ\d])`)
const ORD = r(DEB + String.raw`(premier|premi[èe]re|deuxi[èe]me|seconde?|troisi[èe]me|quatri[èe]me|cinqui[èe]me)\s+(exercice|probl[èe]me|partie|question)`)
const PAR = r(DEB + String.raw`(partie|[ée]preuve|sujet)${FIN}[\s*_:.\-–]*(?:n\s*[°ºo]\s*)?(\d{1,2}|[IVX]{1,5}|[A-F])${FIN}(?!['’])`)
const SUJ = r(DEB + String.raw`(sujet|situation d.[ée]valuation|texte)\s*(?:n\s*[°ºo]\s*)?[:.]?\s*(\d{1,2}|[IVX]{1,4})${FIN}`)
const QUE = r(DEB + String.raw`(?:question|q|qcm)\s*(?:n\s*[°ºo]\s*)?[.\s]*(\d{1,3})${FIN}`)
const NUM = r(String.raw`^[#*_\s\-•]{0,6}(\d{1,3})\s*(?:[*_]{0,2})\s*[).°\-–:\/](?!\d)`, 'u')
type Marque = [ligne: number, numero: number | null, libelle: string]
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()
const val = (x: string | undefined): number | null => {
  if (x === undefined) return null
  const t = x.trim()
  return /^\d+$/.test(t) ? Number(t) : ROM[t.toUpperCase()] ?? (t.length === 1 ? t.toUpperCase().charCodeAt(0) - 64 : MOT[t.toLowerCase()] ?? null)
}
/** Plus longue suite croissante de numéros (saut : nombre de numéros manquants tolérés). */
function monte(l: Marque[], mini: number, saut = 1, libre = false): Marque[] {
  if (!l.length) return []
  const b = l.map((x) => [x])
  for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const d = l[i][1]! - l[j][1]!; if (d >= 1 && d <= 1 + saut && b[j].length + 1 > b[i].length) b[i] = [...b[j], l[i]] }
  const m = b.reduce((a, x) => (x.length > a.length || (x.length === a.length && x[0][1]! < a[0][1]!) ? x : a))
  return m.length >= mini && (libre || m[0][1]! <= 1 + saut) ? m : []
}
const commence = (x: string, l: string[]) => l.some((c) => x.trimStart().startsWith(c))
function marques(l: string[]): [Methode, Marque[]] {
  const e: Marque[] = []
  l.forEach((ligne, i) => {
    const x = ligne.length > 400 && !commence(ligne, ['#']) ? ligne.slice(0, 120) : ligne
    const m = EXO.exec(x)
    if (m) {
      const suite = x.slice(m[0].length), v = m[2] && !/\.{4}|…/.test(m[0]) && !r(String.raw`^\s*(?:pts?|points?)${FIN}`).test(suite) ? val(m[2]) : null, mot = m[1].toLowerCase()
      if (mot.endsWith('s') && v === null) return
      if (v === null && !m[2] && /[a-zà-ÿ]{3,}/.test(suite.slice(0, 12)) && !commence(x, ['#', '*'])) return
      e.push([i, v, mot.startsWith('prob') ? 'Problème' : 'Exercice'])
    } else { const o = ORD.exec(x); if (o) e.push([i, MOT[o[1].toLowerCase()] ?? null, majuscule(o[2])]) }
  })
  if (e.length) {
    // Numéros absents ou repris à zéro (plusieurs épreuves dans un recueil) : on garde tout, dans l'ordre.
    const c: Record<string, number> = {}
    return ['titres', e.map(([i, v, t]) => { c[t] = (c[t] ?? 0) + 1; const seul = v === null && e.filter((z) => z[2] === t).length === 1; return [i, v ?? c[t], seul ? t : `${t} ${v ?? c[t]}`] })]
  }
  const tous = (re: RegExp, f: (m: RegExpExecArray, x: string) => string | null, g: (m: RegExpExecArray) => number | null): Marque[] => l.flatMap((x, i) => { const m = re.exec(x), t = m && f(m, x), n = m && g(m); return m && t && n !== null ? [[i, n, t] as Marque] : [] })
  const q = monte(tous(QUE, () => 'Question', (m) => Number(m[1])), 4, 2, true)
  if (q.length >= 4) return ['questions', q.map(([i, v]) => [i, v, `Question ${v}`])]
  const s = monte(tous(SUJ, (m) => majuscule(m[1]), (m) => val(m[2])), 2, 0)
  if (s.length && !l.some((x) => QUE.test(x))) return ['titres', s.map(([i, v, t]) => [i, v, `${t} ${v}`])]
  const p = monte(tous(PAR, (m, x) => (x.length < 160 ? majuscule(m[1]) : null), (m) => val(m[2]) || null), 2, 0)
  if (p.length >= 2) return ['parties', p.map(([i, v, t]) => [i, v, `${t} ${v}`])]
  const n = monte(tous(NUM, () => 'Question', (m) => Number(m[1])), 5, 1)
  if (!n.length) return ['aucune', []]
  // Questions numérotées : séparables seulement si ce sont des QCM (chacune a ses choix) ; sinon elles se suivent.
  const bornes = [...n.map((x) => x[0]), l.length]
  const qcm = n.filter((_, k) => { const t = l.slice(bornes[k], bornes[k + 1]).join('\n'); return new Set([...t.matchAll(/(?:^|[\s(□☐|>])([A-Ea-e])\s*[).:]/g)].map((m) => m[1])).size >= 2 || /[□☐]/.test(t) }).length
  return qcm < 0.6 * n.length ? ['aucune', []] : ['numeros', n.map(([i, v]) => [i, v, `Question ${v}`])]
}
const premier = (t: string) => t.split(' ')[0]
export function decouper(markdown: string): Decoupe {
  const l: string[] = [], pages: number[] = []; let page = 1
  for (const x of markdown.replace(/\r/g, '').split('\n')) { const m = /^<!-- page (\d+) -->$/.exec(x.trim()); if (m) { page = Number(m[1]); continue } l.push(x); pages.push(page) }
  const mots = (a: number, b: number) => l.slice(a, b).join('\n').match(/[\p{L}\p{N}_]{2,}/gu)?.length ?? 0
  const [methode0, m] = marques(l); let methode = methode0
  let ex: Coupe[] = m.map(([i, v, t], k) => { const fin = m[k + 1]?.[0] ?? l.length; return { numero: v!, libelle: t, debut: i, fin, mots: mots(i, fin), epreuve: 1 } })
  if (methode === 'titres' && ex.length > 1) { // « Exercice 1 (suite) » en haut de page : on fusionne
    const o: Coupe[] = []
    for (const e of ex) { const d = o.at(-1); if (d && d.libelle === e.libelle && d.numero === e.numero && /suite/i.test(l[e.debut])) { d.fin = e.fin; d.mots += e.mots } else o.push(e) }
    ex = o
  }
  ex = ex.filter((e, k) => !(methode === 'titres' && e.mots < 8 && ex.slice(k + 1).some((z) => z.numero === e.numero && premier(z.libelle) === premier(e.libelle) && z.mots >= 8)))
  if (!ex.length && new Set(pages).size <= 16) { ex = [{ numero: 1, libelle: 'Épreuve entière', debut: 0, fin: l.length, mots: mots(0, l.length), epreuve: 1 }]; methode = 'entier' }
  let ep = 1
  ex.forEach((e, k) => { if (k && e.numero === 1 && ex[k - 1].numero >= 1 && premier(e.libelle) === premier(ex[k - 1].libelle)) ep++; e.epreuve = ep }) // numéros qui repartent à 1 : nouvelle épreuve
  const al: string[] = [], n = ex.length, vides = ex.filter((e) => e.mots < 8).length, manque: number[] = [], double: number[] = []
  if (!n) al.push('aucun repère trouvé')
  if (vides) al.push(`${vides} exercice(s) presque vide(s)`)
  for (const cle of new Set(ex.map((e) => `${e.epreuve} ${premier(e.libelle)}`))) {
    const z = ex.filter((e) => `${e.epreuve} ${premier(e.libelle)}` === cle).map((e) => e.numero), vus = new Set(z)
    for (let a = Math.min(...z); a < Math.max(...z); a++) if (!vus.has(a)) manque.push(a)
    double.push(...[...vus].filter((a) => z.filter((b) => b === a).length > 1))
  }
  if (manque.length) al.push(`numéro manquant : ${manque.slice(0, 6).join(', ')}`)
  if (double.length) al.push(`numéro en double : ${double.slice(0, 6).join(', ')}`)
  if (methode === 'entier') al.push('aucun repère, gardé en un seul bloc')
  // Aucun trou : un morceau trop court pour être un exercice reste avec celui qui le précède.
  ex.forEach((e, k) => { e.fin = ex[k + 1]?.debut ?? l.length })
  const z = ex.map((e) => new Set(l.slice(e.debut, e.fin).join(' ').toLowerCase().match(/[\p{L}\p{N}_]{4,}/gu) ?? []))
  if (methode === 'titres') for (let a = 0; a < n; a++) for (let b = a + 1; b < Math.min(n, a + 4); b++) if (z[a].size > 20 && z[b].size > 20 && [...z[a]].filter((x) => z[b].has(x)).length > 0.6 * Math.min(z[a].size, z[b].size)) al.push(`${ex[a].libelle} semble présent deux fois`)
  if (n && mots(0, ex[0].debut) > (methode === 'questions' ? 400 : 250)) al.push('long texte avant le premier exercice')
  if (n > 2 && Math.max(...ex.map((e) => e.mots)) > 0.8 * mots(0, l.length)) al.push('un exercice contient presque tout')
  return { lignes: l, methode, alertes: al, exercices: ex }
}
/** Consignes (tout ce qui précède le premier exercice), puis un texte par exercice. */
export function morceaux(d: Decoupe) {
  const t = (a: number, b: number) => d.lignes.slice(a, b).join('\n').trim()
  return d.exercices.length ? { consignes: t(0, d.exercices[0].debut), exercices: d.exercices.map((e) => ({ libelle: e.libelle, numero: String(e.numero), epreuve: e.epreuve, markdown: t(e.debut, e.fin) })).filter((e) => e.markdown) } : { consignes: '', exercices: [{ libelle: 'Document entier', numero: '1', epreuve: 1, markdown: t(0, d.lignes.length) }] }
}

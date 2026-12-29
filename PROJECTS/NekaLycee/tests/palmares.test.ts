import { describe, expect, it } from 'vitest'
import { construire, distance, estClassable, etatDe, evolution, filtrer, masquerSeries, motifHorsRang, pct, points, rangs, rechercher, tauxDe, tete, triParDefaut, trier, trisPossibles, type Lycee, type Resultat } from '@/features/palmares/calcul'
import { LYCEES, NOM_LONG, resultatsPour } from '@/features/palmares/donnees.demo'

const R = (p: Partial<Resultat> = {}): Resultat => ({ lycee: 'a', session: 2026, source: 'official_cnece', methode: 'published', confirme: '2026-12-01', inscrits: null, candidats: 100, admis: 40, tauxPublie: null, rangOfficiel: null, mentions: null, series: [], ...p })
const L = (slug: string, p: Partial<Lycee> = {}): Lycee => ({ slug, nom: `Lycée ${slug}`, commune: 'V', region: 'R', academie: 'A', statut: 'public', ...p })
const lot = (n: number, f: (i: number) => Partial<Resultat> = () => ({})) => {
  const l = Array.from({ length: n }, (_, i) => L(`l${String(i).padStart(2, '0')}`))
  return { l, r: l.map((x, i) => R({ lycee: x.slug, admis: 90 - i, ...f(i) })) }
}

describe('taux et états', () => {
  it('calcule sur les présents, jamais sur les inscrits', () => {
    expect(tauxDe(R())).toBe(40)
    expect(tauxDe(R({ candidats: null, inscrits: 100 }))).toBeNull()
    expect(tauxDe(R({ candidats: 0, admis: 0 }))).toBeNull()
  })
  it('fait primer le taux publié', () => expect(tauxDe(R({ tauxPublie: 41.5 }))).toBe(41.5))
  it('distingue les états', () => {
    expect(etatDe(null)).toBe(1)
    expect(etatDe(R({ admis: null, candidats: null }))).toBe(1)
    expect(etatDe(R({ candidats: null }))).toBe(2)
    expect(etatDe(R())).toBe(3)
    expect(etatDe(R({ candidats: 29, admis: 10 }))).toBe('hors_rang')
    expect(etatDe(R({ source: 'press_reported' }))).toBe('hors_rang')
    expect(etatDe(R({ source: 'press_reported', candidats: null }))).toBe('hors_rang')
  })
  it('exige 30 candidats, une source officielle, une confirmation et aucun signalement en cours', () => {
    expect(estClassable(R({ candidats: 30, admis: 3 }))).toBe(true)
    expect(estClassable(R({ candidats: 29, admis: 3 }))).toBe(false)
    expect(estClassable(R({ confirme: null }))).toBe(false)
    expect(estClassable(R({ suspendu: true }))).toBe(false)
    expect(estClassable(R({ source: 'school_submitted' }))).toBe(false)
    expect(estClassable(R({ tauxPublie: 50, candidats: null }))).toBe(false)
  })
  it('explique chaque absence de rang', () => {
    expect(motifHorsRang(R())).toBeNull()
    expect(motifHorsRang(R({ suspendu: true }))).toMatch(/signalement/)
    expect(motifHorsRang(R({ candidats: 12, admis: 3 }))).toMatch(/moins de 30/)
    expect(motifHorsRang(R({ candidats: null }))).toMatch(/Ni taux ni rang/)
  })
})

describe('rangs', () => {
  it('donne 1, 2, 2, 4', () => expect([...rangs([50, 80, 70, 70], (x) => x).entries()].sort((a, b) => b[0] - a[0]).map((e) => e[1])).toEqual([1, 2, 4]))
  it('garde les ex aequo distincts', () => {
    const o = [{ v: 80 }, { v: 70 }, { v: 70 }, { v: 60 }]
    const m = rangs(o, (x) => x.v)
    expect(o.map((x) => m.get(x))).toEqual([1, 2, 2, 4])
  })
  it('classe séparément le pays et l’académie, sans les hors rang', () => {
    const l = [L('a'), L('b', { academie: 'B' }), L('c'), L('d')]
    const x = construire(l, [R({ lycee: 'a', admis: 50 }), R({ lycee: 'b', admis: 60 }), R({ lycee: 'c', admis: 40 }), R({ lycee: 'd', admis: 99, source: 'press_reported' })], 2026)
    expect(x.map((i) => [i.rang, i.rangAcademie])).toEqual([[2, 1], [1, 1], [3, 2], [null, null]])
  })
})

describe('petits effectifs', () => {
  const s = (code: string, candidats: number | null, admis = 2) => ({ code, candidats, admis })
  const caches = (x: ReturnType<typeof masquerSeries>) => x.filter((i) => i.masquee).map((i) => i.code)
  it('masque la petite série et la plus petite des autres', () => expect(caches(masquerSeries([s('TSE', 40), s('TAL', 3), s('TLL', 12)]))).toEqual(['TAL', 'TLL']))
  it('ne masque rien de plus quand deux séries sont déjà masquées', () => expect(caches(masquerSeries([s('TSE', 40), s('TAL', 3), s('TLL', 4)]))).toEqual(['TAL', 'TLL']))
  it('ne masque rien à partir de 5', () => expect(caches(masquerSeries([s('TSE', 40), s('TAL', 5)]))).toEqual([]))
  it('utilise les admis si les candidats sont inconnus', () => expect(caches(masquerSeries([s('TSE', null, 40), s('TAL', null, 3)]))).toEqual(['TSE', 'TAL']))
  it('ne laisse aucun chiffre dans une série masquée', () => expect(masquerSeries([s('TAL', 3)])[0]).toEqual({ code: 'TAL', masquee: true, candidats: null, admis: null, taux: null }))
  it('retire les mentions sous 5 admis', () => {
    const mentions = { excellent: 0, tresBien: 0, bien: 0, assezBien: 1, passable: 3 }
    expect(construire([L('a')], [R({ admis: 4, mentions })], 2026)[0].mentions).toBeNull()
  })
})

describe('évolution', () => {
  it('compte en points entre sessions consécutives', () => expect(evolution(R({ session: 2025, admis: 35 }), R())).toBe(5))
  it('refuse un trou, une source différente ou une année non classable', () => {
    expect(evolution(R({ session: 2024 }), R())).toBeNull()
    expect(evolution(R({ session: 2025, source: 'press_reported' }), R())).toBeNull()
    expect(evolution(R({ session: 2025, candidats: 20, admis: 5 }), R())).toBeNull()
    expect(evolution(undefined, R())).toBeNull()
  })
})

describe('distinctions', () => {
  it('attribue le top 10 par règle', () => {
    const { l, r } = lot(15)
    expect(construire(l, r, 2026).filter((x) => x.distinctions.some((d) => d.code === 'top10_national'))).toHaveLength(10)
  })
  it('ne récompense jamais une baisse', () => {
    const x = construire([L('a')], [R({ session: 2025, admis: 60 }), R()], 2026)
    expect(x[0].distinctions.some((d) => d.code === 'best_progress')).toBe(false)
  })
  it('retient les 10 % de tête en sciences, à partir de 30 candidats', () => {
    const { l, r } = lot(20, (i) => ({ series: [{ code: 'TSE', candidats: i === 0 ? 20 : 40, admis: 20 - (i ? i : 0) }] }))
    expect(construire(l, r, 2026).filter((x) => x.distinctions.some((d) => d.code === 'science_hub')).map((x) => x.lycee.slug)).toEqual(['l01', 'l02'])
  })
})

describe('rails', () => {
  it('reste vide sous 10 lycées classables', () => {
    const neuf = lot(9), dix = lot(10)
    expect(tete(construire(neuf.l, neuf.r, 2026))).toEqual([])
    expect(tete(construire(dix.l, dix.r, 2026))).toHaveLength(10)
  })
  it('applique le seuil de 30 candidats à la série', () => {
    const { l, r } = lot(11, (i) => ({ series: [{ code: 'TSE', candidats: i < 2 ? 29 : 30, admis: 10 }, { code: 'TLL', candidats: 60, admis: 30 }] }))
    const x = construire(l, r, 2026)
    expect(tete(x, { serie: 'TSE' })).toEqual([])
    expect(tete(x, { serie: 'TLL' }).every((t) => t.rang === 1)).toBe(true)
  })
})

describe('recherche, filtres, tri', () => {
  const l = [L('a', { nom: 'Lycée Exemple de la Vallée' }), L('b', { nom: 'Lycée Exemple du Karité', commune: 'Ségué' }), L('c', { nom: 'Lycée Exemple des Tisserands', statut: null })]
  const x = construire(l, [R({ lycee: 'a', admis: 30 }), R({ lycee: 'b', admis: 90, candidats: null, series: [{ code: 'TSE', candidats: null, admis: 90 }] })], 2026)
  const slugs = (y: typeof x) => y.map((i) => i.lycee.slug)
  it('ignore accents et casse', () => expect(slugs(rechercher(x, 'VALLEE'))).toEqual(['a']))
  it('tolère une faute, une inversion et une ville', () => {
    expect(slugs(rechercher(x, 'karitté'))).toEqual(['b'])
    expect(slugs(rechercher(x, 'tisesrand'))).toEqual(['c'])
    expect(slugs(rechercher(x, 'segue'))).toEqual(['b'])
  })
  it('ne ramène pas n’importe quoi', () => expect(rechercher(x, 'zzzzzz')).toEqual([]))
  it('rend tout pour une recherche vide', () => expect(rechercher(x, '  ')).toHaveLength(3))
  it('mesure les distances', () => { expect(distance('mali', 'mlai')).toBe(1); expect(distance('abc', 'abcdefg')).toBe(3) })
  it('filtre, y compris le statut inconnu', () => { expect(slugs(filtrer(x, { statut: 'inconnu' }))).toEqual(['c']); expect(slugs(filtrer(x, { serie: 'TSE' }))).toEqual(['b']) })
  it('place les lycées sans valeur à la fin', () => { expect(slugs(trier(x, 'taux'))).toEqual(['a', 'b', 'c']); expect(slugs(trier(x, 'admis'))).toEqual(['b', 'a', 'c']) })
  it('choisit le tri selon les données', () => {
    expect(triParDefaut(x)).toBe('taux')
    expect(triParDefaut([x[1], x[2]])).toBe('admis')
    expect(triParDefaut([x[2]])).toBe('alpha')
    expect(trisPossibles(x).progression).toBe(false)
  })
})

describe('jeu de démonstration', () => {
  it('ne contient que des noms fictifs et uniques', () => {
    expect(LYCEES).toHaveLength(45)
    expect(NOM_LONG).toHaveLength(119)
    expect(new Set(LYCEES.map((l) => l.slug)).size).toBe(45)
    for (const l of LYCEES) { expect(l.nom).toContain('Exemple'); expect(l.commune.toLowerCase()).toContain('fictive') }
  })
  it('couvre tous les états et chaque type de source', () => {
    const x = construire(LYCEES, resultatsPour('classement'), 2026)
    expect(new Set(x.map((l) => l.etat))).toEqual(new Set([1, 2, 3, 'hors_rang']))
    expect(new Set(x.flatMap((l) => (l.resultat ? [l.resultat.source] : []))).size).toBe(4)
    expect(x.some((l) => l.series.some((s) => s.masquee))).toBe(true)
    expect(x.some((l) => l.resultat?.suspendu)).toBe(true)
    expect(tete(x).length).toBeGreaterThanOrEqual(10)
    expect(tete(x, { academie: 'Académie exemple A' }).length).toBeGreaterThanOrEqual(10)
    expect(tete(x, { serie: 'TSExp' }).length).toBeGreaterThanOrEqual(10)
  })
  it('reste cohérent', () => {
    for (const r of resultatsPour('classement')) {
      if (r.candidats !== null) expect(r.admis!).toBeLessThanOrEqual(r.candidats)
      expect(r.series.reduce((s, x) => s + x.admis, 0)).toBe(r.admis)
      if (r.mentions) expect(Object.values(r.mentions).reduce((a, b) => a + b, 0)).toBe(r.admis)
    }
  })
  it('n’affiche ni taux ni rang dans la vue effectifs, ni chiffre dans l’annuaire', () => {
    const e = construire(LYCEES, resultatsPour('effectifs'), 2026)
    expect(e.every((l) => l.taux === null && l.rang === null && l.points === null && !l.distinctions.length)).toBe(true)
    expect(tete(e)).toEqual([])
    expect(construire(LYCEES, resultatsPour('annuaire'), 2026).every((l) => l.etat === 1)).toBe(true)
  })
})

it('met en forme les nombres', () => {
  expect(pct(74)).toBe('74,0 %'); expect(points(4.2)).toBe('+4,2 points'); expect(points(-1)).toBe('−1,0 point')
})

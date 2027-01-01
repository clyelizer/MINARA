import { describe, expect, it } from 'vitest'
import { CLASSES, MATIERES, TEXTE_BAC, chapitre, epreuvesDe, matiere, matieresDe, normaliser, ressource } from '@/data'
import { planifier } from '@/store/quiz'
import { RESSOURCES } from '@/data/ressources'
import { lireQuestion } from '@/data/documents'
import { formulesDe, imagesDe, lireBloc, lireTableau } from '@/ui/lireMarkdown'
import { chapitresTravailles } from '@/store/eleve'
import { chercher, depuisUrl, versUrl } from '@/features/bibliotheque/recherche'

const vide = depuisUrl(new URLSearchParams())
describe('référentiel et catalogue', () => {
  it('couvre les trois niveaux', () => {
    expect(CLASSES.filter((c) => c.niveau === '10E')).toHaveLength(1)
    expect(CLASSES.filter((c) => c.niveau === '11E')).toHaveLength(3)
    expect(CLASSES.filter((c) => c.niveau === 'TERM')).toHaveLength(6)
  })
  it('ne contient aucun lien cassé entre ressources, classes, matières et chapitres', () => {
    for (const r of RESSOURCES) {
      for (const c of r.classes) expect(CLASSES.some((x) => x.id === c), `${r.id} ${c}`).toBe(true)
      for (const m of r.matieres) expect(matiere(m), `${r.id} ${m}`).toBeTruthy()
      for (const c of r.chapitres) expect(chapitre(c), `${r.id} ${c}`).toBeTruthy()
      expect(Boolean(r.url) !== Boolean(r.interne), r.id).toBe(true)
    }
  })
  it('ne présente jamais une copie comme officielle, et ne garde aucun contenu interne dans le code', () => {
    for (const r of RESSOURCES) { if (r.copie) expect(r.source).not.toBe('official'); expect(r.interne).toBeUndefined() }
  })
  it('tire chaque coefficient de l’arrêté de 2014, avec les totaux du texte : 16 et 17 h', () => {
    expect(JSON.stringify(MATIERES)).not.toMatch(/coef/i)
    expect(new URL(TEXTE_BAC.url).hostname).toBe('sgg-mali.ml'); expect(TEXTE_BAC.reserve).toMatch(/à confirmer/)
    for (const c of CLASSES) {
      const e = epreuvesDe(c.id)
      expect(e.length).toBe(c.niveau === 'TERM' ? 6 : 0)
      if (e.length) { expect(e.reduce((s, x) => s + x.coefficient, 0)).toBe(16); expect(e.reduce((s, x) => s + x.minutes, 0)).toBe(17 * 60) }
      for (const x of e) expect(matiere(x.matiere)?.classe).toBe(c.id)
    }
  })
  it('n’a que des liens https distincts, rattachés à des classes et matières connues', () => {
    expect(new Set(RESSOURCES.map((r) => r.id)).size).toBe(RESSOURCES.length)
    for (const r of RESSOURCES) { if (r.url) expect(new URL(r.url).protocol).toBe('https:'); for (const m of r.matieres) expect(r.classes).toContain(matiere(m)?.classe) }
  })
  it('ne montre pas de sujet du bac en 10e et en 11e', () => {
    for (const c of CLASSES.filter((x) => x.niveau !== 'TERM')) expect(chercher(c.id, vide, new Set()).some((r) => r.type === 'exam')).toBe(false)
  })
})
describe('recherche', () => {
  it('ignore accents et casse', () => {
    expect(chercher('TERM-TSE', { ...vide, q: 'MATHEMATIQUES annales' }, new Set()).map((r) => r.id)).toContain('bac-tse-math')
    expect(normaliser('Équations – Œuvre')).toBe('equations oeuvre')
  })
  it('garde la classe dans l’URL et retire les filtres vides', () => {
    const p = versUrl(new URLSearchParams('classe=11E-S&type=course'), { ...vide, q: 'x' })
    expect(p.toString()).toBe('classe=11E-S&q=x')
  })
})
describe('progression', () => {
  it('le dernier événement l’emporte, quel que soit l’ordre d’arrivée', () => {
    const e = [{ id: 'b', chapitre: 'x', op: 'annule' as const, le: 2 }, { id: 'a', chapitre: 'x', op: 'travaille' as const, le: 1 }, { id: 'c', chapitre: 'y', op: 'travaille' as const, le: 1 }]
    expect([...chapitresTravailles(e)]).toEqual(['y'])
    expect([...chapitresTravailles([...e].reverse())]).toEqual(['y'])
  })
  it('changer de classe ne touche pas aux chapitres des autres classes', () => {
    const ids = CLASSES.map((c) => matieresDe(c.id).map((m) => m.id))
    expect(new Set(ids.flat()).size).toBe(ids.flat().length)
    expect(ressource('inconnue')).toBeUndefined()
  })
})

describe('texte des documents', () => {
  it('lit une question à choix, et refuse zéro ou deux bonnes réponses', () => {
    expect(lireQuestion('Capitale ?\n- [ ] Ségou\n- [x] Bamako')).toEqual({ q: 'Capitale ?', choix: ['Ségou', 'Bamako'], bonne: 1 })
    expect(lireQuestion('Capitale ?\n- [ ] Ségou\n- [ ] Bamako')).toBeNull(); expect(lireQuestion('Capitale ?\n- [x] Ségou\n- [x] Bamako')).toBeNull(); expect(lireQuestion('Texte seul')).toBeNull()
  })
  it('trouve formules, images et tableaux', () => {
    expect(formulesDe('Soit $x^2$ et\n\n$$y=1$$').map((x) => x.trim())).toEqual(['x^2', 'y=1']); expect(imagesDe('![a](images/f.png) ![b](images/f.png)')).toEqual(['f.png'])
    expect(lireTableau('<table><tr><td>a</td><td colspan="2">b</td></tr></table>')[0]).toMatchObject([{ texte: 'a', large: 1 }, { texte: 'b', large: 2 }]); expect(lireBloc('- un\n- deux')).toEqual([{ t: 'liste', items: ['un', 'deux'] }])
  })
})
describe('révisions planifiées', () => {
  const J = 86_400_000, midi = new Date(2026, 11, 29, 12).getTime(), jours = (ms: number) => Math.round((ms - new Date(2026, 11, 29).getTime()) / J)
  it('espace les révisions quand le quiz est réussi à la date prévue', () => {
    const a = planifier(undefined, 5, 5, midi); expect(jours(a.prochaine)).toBe(3)
    const b = planifier(a, 4, 5, a.prochaine + 1000); expect(Math.round((b.prochaine - a.prochaine) / J)).toBe(7)
  })
  it('ramène au lendemain après un échec, et n’avance pas si on refait le quiz trop tôt', () => {
    expect(jours(planifier(undefined, 2, 5, midi).prochaine)).toBe(1)
    const a = planifier(undefined, 5, 5, midi); const b = planifier(a, 5, 5, midi + 1000)
    expect([b.palier, b.prochaine]).toEqual([a.palier, a.prochaine]); expect(jours(planifier(a, 1, 5, midi + 1000).prochaine)).toBe(1)
  })
})

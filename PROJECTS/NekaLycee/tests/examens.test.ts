import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { duree, ecoule, echeanceDe, horloge, palier, restant } from '@/features/examens/chrono'
import { commencer, ecrireSecours, enregistrer, evaluer, rendre, reprendre } from '@/features/examens/tentatives'
import { etapes, memeSujet, sujet, sujetsDe } from '@/features/examens/sujets'
import { poserClasse, type DocumentRef } from '@/data/documents'
import { db } from '@/store/db'

const memoire = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v), removeItem: (k: string) => void memoire.delete(k) } })
const MIN = 60_000
beforeEach(async () => { memoire.clear(); await (await db()).clear('tentatives') })

describe('chronomètre', () => {
  it('se calcule depuis l’heure de fin, même après une longue mise en veille', () => {
    const fin = echeanceDe(1000, 60)
    expect(restant(fin, 1000 + 45 * MIN)).toBe(15 * MIN)
    expect(restant(fin, 1000 + 500 * MIN)).toBe(0)
    expect(ecoule(fin, fin - 1)).toBe(false); expect(ecoule(fin, fin)).toBe(true); expect(ecoule(undefined, fin)).toBe(false)
  })
  it('alerte à 30 puis 5 minutes, jamais dès le départ', () => {
    const p = (total: number, reste: number) => palier(0, total * MIN, (total - reste) * MIN)
    expect([p(60, 31), p(60, 30), p(60, 6), p(60, 5), p(60, 0)]).toEqual([null, 30, 30, 5, 5])
    expect(p(30, 30)).toBeNull(); expect(p(30, 5)).toBe(5)
  })
  it('affiche des durées lisibles', () => {
    expect([horloge(3_909_000), horloge(309_000), horloge(1), horloge(0)]).toEqual(['1:05:09', '05:09', '00:01', '00:00'])
    expect([duree(45), duree(90), duree(120)]).toEqual(['45 min', '1 h 30', '2 h'])
  })
})

describe('tentatives', () => {
  it('garde une seule tentative ouverte par sujet', async () => {
    const [a, b] = await Promise.all([commencer('s', '10E-COM', 60), commencer('s', '10E-COM')])
    expect(b.id).toBe(a.id); expect(await (await db()).count('tentatives')).toBe(1)
  })
  it('enregistre et reprend les réponses et la position', async () => {
    const t = await commencer('s', '10E-COM')
    await enregistrer(t.id, { q1: 'un' }, 1); await enregistrer(t.id, { q2: 'deux' }, 2)
    expect(await reprendre('s')).toMatchObject({ reponses: { q1: 'un', q2: 'deux' }, position: 2 })
  })
  it('récupère la copie de secours après une fermeture brutale', async () => {
    const t = await commencer('s', '10E-COM')
    await enregistrer(t.id, { q1: 'début' }, 0); ecrireSecours(t.id, { q1: 'début et suite' }, 3)
    expect(await reprendre('s')).toMatchObject({ reponses: { q1: 'début et suite' }, position: 3 })
    expect(memoire.size).toBe(0)
  })
  it('rend la copie à l’échéance sans perdre la dernière réponse', async () => {
    const t = await commencer('s', '10E-COM', 30, 0)
    ecrireSecours(t.id, { q1: 'dernière ligne' }, 0)
    expect(await reprendre('s', 90 * MIN)).toMatchObject({ fin: 30 * MIN, reponses: { q1: 'dernière ligne' } })
  })
  it('n’accepte qu’une remise et verrouille la copie', async () => {
    const t = await commencer('s', '10E-COM', undefined, 0)
    const r = await Promise.all([rendre(t.id, { q1: 'a' }, 10), rendre(t.id, { q1: 'b' }, 20)])
    expect(r.map((x) => [x?.fin, x?.reponses.q1])).toEqual([[10, 'a'], [10, 'a']])
    expect((await enregistrer(t.id, { q1: 'c' }, 0))?.reponses.q1).toBe('a')
    expect(await reprendre('s')).toBeUndefined()
    expect((await commencer('s', '10E-COM')).id).not.toBe(t.id)
  })
  it('réserve l’autoévaluation aux copies rendues', async () => {
    const t = await commencer('s', '10E-COM')
    expect((await evaluer(t.id, 'q1', 'acquis'))?.autoevaluation).toBeUndefined()
    await rendre(t.id)
    expect((await evaluer(t.id, 'q1', 'acquis'))?.autoevaluation).toEqual({ q1: 'acquis' })
  })
})

it('un sujet se retrouve par son ancienne adresse, et une leçon n’est pas un sujet', () => {
  const base = { classes: ['TERM-TSE'], matieres: [], chapitres: [], exercices: [{ id: 'e1', titre: 'Exercice 1', chapitres: [], corrige: false }, { id: 'e2', titre: 'Exercice 2', chapitres: [], corrige: false }] }
  poserClasse('TERM-TSE', [{ ...base, id: 'd1', genre: 'examen', titre: 'Sujet', anciens: ['vieux'] }, { ...base, id: 'd2', genre: 'lecon', titre: 'Leçon', anciens: [] }] as unknown as DocumentRef[])
  expect(sujetsDe('TERM-TSE').map((d) => d.id)).toEqual(['d1']); expect(sujet('d2')).toBeUndefined()
  const d = sujet('vieux')!; expect(d.id).toBe('d1'); expect(memeSujet('vieux', d)).toBe(true); expect(etapes(d).map((e) => e.numero)).toEqual([1, 2])
})

import { describe, expect, it } from 'vitest'
import { Refus, actionsPossibles, agir, changerPermission, changerRole, creer, deciderImport, deposerImport, erreursSaisie, etatInitial, journaliser, modifier, peut, traiterSignalement, verifierJournal, type Etat, type Saisie } from '@/features/equipe/regles'
import { analyser, echantillon, lireCsv, lireFichier } from '@/features/equipe/importer'

const S: Saisie = { titre: 'Devoir de maths', type: 'assignment', classe: '10E-COM', matiere: '10E-COM-mathematiques', sourceTitre: 'Page', organisme: 'Exemple', sourceClasse: 'community', url: 'https://exemple.test/d', diffusion: 'lien', droits: 'link_only', preuve: '' }
/** Deux administrateurs, pour vérifier que personne ne valide son propre travail. */
const duo = (): Etat => { const e = etatInitial(); return { ...e, personnes: [...e.personnes, { id: 'admin2', nom: 'B', role: 'admin', permissions: [] }] } }
const cree = (qui = 'contrib') => creer(duo(), qui, 'r', S, 1)
const suite = (e: Etat, ...l: [string, Parameters<typeof agir>[3], string?][]) => l.reduce((x, [q, a, m], i) => agir(x, q, 'r', a, i + 2, m), e)
const etat = (e: Etat) => e.ressources[0].etat

describe('ressources', () => {
  it('suit toutes les étapes jusqu’à la publication', () => {
    const etapes: string[] = []; let e = cree()
    for (const [q, a] of [['contrib', 'envoyer'], ['contenu', 'commencer'], ['contenu', 'approuver_contenu'], ['droits', 'approuver_droits'], ['publication', 'publier']] as const) { e = suite(e, [q, a]); etapes.push(etat(e)) }
    expect(etapes).toEqual(['submitted', 'review_pedagogy', 'review_rights', 'approved', 'published'])
    expect(e.journal).toHaveLength(6)
  })
  it('refuse de sauter une étape', () => {
    expect(() => suite(cree(), ['publication', 'publier'])).toThrow(Refus)
    expect(() => suite(cree(), ['contrib', 'envoyer'], ['contenu', 'approuver_contenu'])).toThrow(Refus)
  })
  it('l’auteur ne relit pas et ne publie pas, même administrateur', () => {
    const e = suite(cree('admin2'), ['admin2', 'envoyer'])
    expect(() => suite(e, ['admin2', 'commencer'])).toThrow(/auteur ne relit pas/)
    const pret = suite(e, ['admin', 'commencer'], ['admin', 'approuver_contenu'], ['droits', 'approuver_droits'])
    expect(() => suite(pret, ['admin2', 'publier'])).toThrow(/auteur ne publie pas/)
    expect(etat(suite(pret, ['admin', 'publier']))).toBe('published')
  })
  it('exige deux relectures valables même si l’état est forcé', () => {
    const e = cree(); const force = { ...e, ressources: [{ ...e.ressources[0], etat: 'approved' as const, relectures: [{ genre: 'contenu' as const, avis: 'approuve' as const, par: 'contenu', le: 1 }, { genre: 'droits' as const, avis: 'approuve' as const, par: 'contrib', le: 1 }] }] }
    expect(() => suite(force, ['publication', 'publier'])).toThrow(/Deux relectures/)
  })
  it('motive un refus puis reprend deux relectures neuves', () => {
    const e = suite(cree(), ['contrib', 'envoyer'], ['contenu', 'commencer'], ['contenu', 'approuver_contenu'])
    expect(() => suite(e, ['droits', 'refuser', 'non'])).toThrow(/10 caractères/)
    const r = suite(e, ['droits', 'refuser', 'Source à préciser'])
    expect(etat(r)).toBe('rejected')
    expect(suite(modifier(r, 'contrib', 'r', { ...S, titre: 'Titre corrigé' }, 9), ['contrib', 'envoyer']).ressources[0]).toMatchObject({ titre: 'Titre corrigé', relectures: [], etat: 'submitted', auteur: 'contrib' })
  })
  it('un tiers ne modifie pas et l’auteur reste fixe', () => {
    expect(() => modifier(cree(), 'admin', 'r', S, 2)).toThrow(/auteur/)
    expect(modifier(cree(), 'contrib', 'r', { ...S, auteur: 'admin', etat: 'published' } as Saisie, 2).ressources[0]).toMatchObject({ auteur: 'contrib', etat: 'draft' })
  })
  it('refuse un fichier hébergé sans droit et une adresse non web', () => {
    expect(erreursSaisie({ ...S, diffusion: 'fichier' })).toHaveProperty('droits')
    expect(erreursSaisie({ ...S, diffusion: 'fichier', droits: 'open_licence', preuve: 'CC BY' })).toEqual({})
    expect(erreursSaisie({ ...S, url: 'javascript:alert(1)' })).toHaveProperty('url')
  })
  it('propose seulement les actions permises', () => {
    const e = suite(cree(), ['contrib', 'envoyer'])
    expect(actionsPossibles(e, 'contrib', 'r')).toEqual([]); expect(actionsPossibles(e, 'contenu', 'r')).toEqual(['commencer'])
    expect(actionsPossibles(suite(e, ['contenu', 'commencer']), 'contenu', 'r')).toEqual(['approuver_contenu', 'refuser'])
  })
})
describe('rôles et journal', () => {
  const p = (id: string) => etatInitial().personnes.find((x) => x.id === id)
  it('un étudiant n’a aucune permission, un administrateur les a toutes', () => {
    expect(peut(p('eleve'), 'course.create')).toBe(false); expect(peut(p('admin'), 'role.assign')).toBe(true)
    expect(peut({ id: 'x', nom: 'x', role: 'student', permissions: ['course.create'] }, 'course.create')).toBe(false)
  })
  it('chaque permission de créer vaut pour son type de contenu', () => {
    expect(() => creer(etatInitial(), 'contrib', 'r', { ...S, type: 'exam' }, 1)).toThrow(/créer des examens/)
    expect(() => creer(etatInitial(), 'examens', 'r', S, 1)).toThrow(/créer des exercices/)
    expect(() => modifier(cree(), 'contrib', 'r', { ...S, type: 'exam' }, 2)).toThrow(/créer des examens/)
    expect(etat(creer(etatInitial(), 'examens', 'r', { ...S, type: 'exam' }, 1))).toBe('draft')
  })
  it('l’administrateur donne puis retire une permission', () => {
    let e = changerRole(etatInitial(), 'admin', 'eleve', 'contributor', 1)
    const eleve = () => e.personnes.find((x) => x.id === 'eleve')!
    expect(eleve()).toMatchObject({ role: 'contributor', permissions: [] })
    e = changerPermission(e, 'admin', 'eleve', 'exam.create', true, 2); expect(peut(eleve(), 'exam.create')).toBe(true)
    e = changerPermission(e, 'admin', 'eleve', 'exam.create', false, 3); expect(peut(eleve(), 'exam.create')).toBe(false)
    e = changerPermission(e, 'admin', 'eleve', 'exam.create', true, 4); e = changerRole(e, 'admin', 'eleve', 'student', 5)
    expect(eleve().permissions).toEqual([]); expect(e.journal).toHaveLength(5)
  })
  it('refuse les attributions interdites', () => {
    expect(() => changerRole(etatInitial(), 'admin', 'admin', 'student', 1)).toThrow(/propre rôle/)
    expect(() => changerRole(etatInitial(), 'contrib', 'eleve', 'admin', 1)).toThrow(/Permission/)
    expect(() => changerPermission(etatInitial(), 'contrib', 'contrib', 'resource.publish', true, 1)).toThrow(/Permission/)
    expect(() => changerPermission(etatInitial(), 'admin', 'eleve', 'exam.create', true, 1)).toThrow(/contributeur/)
    expect(() => changerPermission(etatInitial(), 'admin', 'contrib', 'role.assign', true, 1)).toThrow(/réservée/)
  })
  it('journal en ajout seul', () => {
    const j = cree().journal
    expect(() => { (j as unknown[]).pop() }).toThrow(); expect(() => { (j[0] as { qui: string }).qui = 'x' }).toThrow()
    expect(() => verifierJournal(j, [])).toThrow(/ajout seul/); expect(() => verifierJournal(j, [{ ...j[0], qui: 'x' }])).toThrow(/ajout seul/)
    expect(() => verifierJournal(j, journaliser(cree(), { le: 2, qui: 'a', action: 'b', objet: 'c' }).journal)).not.toThrow()
  })
  it('signalement : étapes, réponse, aucune donnée du demandeur', () => {
    const s = { reference: 'NL-1', etat: 'received' as const, nom: 'Secret' }
    expect(() => traiterSignalement(etatInitial(), 'contrib', s, 'under_review', '', 1)).toThrow(/Permission/)
    expect(() => traiterSignalement(etatInitial(), 'droits', s, 'accepted', 'Une réponse complète', 1)).toThrow(/étape/)
    expect(() => traiterSignalement(etatInitial(), 'droits', { ...s, etat: 'under_review' }, 'accepted', '', 1)).toThrow(/10 caractères/)
    expect(JSON.stringify(traiterSignalement(etatInitial(), 'droits', s, 'under_review', '', 1).etat.journal)).not.toContain('Secret')
  })
})
const T = 'code_etablissement;serie;mention;statut\n'
describe('import du palmarès', () => {
  it.each(['nom', 'Prénom', 'NOM_PRENOM', 'Date de naissance', 'Né le', 'lieu_naissance', 'N° candidat'])('refuse la colonne %s', (c) => {
    expect(analyser(`code_etablissement;serie;mention;statut;${c}\nA1;TSE;AB;R;Untel`)).toMatchObject({ ok: false, personnel: true })
  })
  it('refuse toute colonne inconnue et ne recopie pas les cellules', () => {
    expect(analyser('code_etablissement,serie,mention,statut,x\nA1,TSE,AB,R,Untel')).toMatchObject({ ok: false, personnel: true })
    const r = analyser(T + 'Untel Prénom;TSE;AB;R\nA;Untel;AB;R\nA;TSE;Untel;R\nA;TSE;AB;Untel')
    expect(r).toMatchObject({ ok: false }); expect(JSON.stringify(r)).not.toContain('Untel')
  })
  it('agrège, exclut les candidats libres et protège les petits effectifs', () => {
    const r = analyser(T + 'a1;TSE;AB;R\n'.repeat(5) + 'A1;tsexp;Très bien;r\nA1;TSE;B;CL\nB2;TSS;P;R\n')
    expect(r).toEqual({ ok: true, total: 8, libres: 1, lycees: [{ code: 'A1', admis: 6, series: { TSE: 5, TSExp: 1 }, mentions: { 'Assez bien': 5, 'Très bien': 1 } }, { code: 'B2', admis: 1, series: { TSS: 1 }, mentions: null }] })
  })
  it('lit guillemets, tabulations, BOM et Windows-1252', async () => {
    expect(lireCsv('\uFEFFa,b\r\n"x, ""y""",z\r\n')).toEqual([['a', 'b'], ['x, "y"', 'z']]); expect(lireCsv('a\tb\n1\t2')[1]).toEqual(['1', '2'])
    expect(await lireFichier(new Blob([new Uint8Array([0xe9])]))).toBe('é')
  })
  it('échantillon de 5 %, au moins un', () => { expect(echantillon([1, 2, 3])).toHaveLength(1); expect(new Set(echantillon(Array.from({ length: 101 }, (_, i) => i))).size).toBe(6) })
  it('la saisie et la publication restent séparées', () => {
    const i = { id: 'i', session: 2026, document: 'Liste', url: 'https://exemple.test', total: 6, libres: 1, lycees: [{ code: 'A', admis: 5, series: { TSE: 5 }, mentions: null }] }
    expect(() => deposerImport(duo(), 'admin2', { ...i, total: 7 }, 1)).toThrow(/total/)
    const e = deposerImport(duo(), 'admin2', i, 1)
    expect(() => deciderImport(e, 'admin2', 'i', { publier: true, echantillonRelu: true }, 2)).toThrow(/ne peut pas les publier/)
    expect(() => deciderImport(e, 'palmares', 'i', { publier: true, echantillonRelu: true }, 2)).toThrow(/Permission/)
    expect(() => deciderImport(e, 'publication', 'i', { publier: true }, 2)).toThrow(/échantillon/)
    const f = deciderImport(e, 'publication', 'i', { publier: true, echantillonRelu: true }, 2)
    expect(f.imports[0]).toMatchObject({ etat: 'published', decidePar: 'publication' }); expect(() => deciderImport(f, 'publication', 'i', { publier: false, motif: 'motif suffisant' }, 3)).toThrow(/déjà/)
  })
})

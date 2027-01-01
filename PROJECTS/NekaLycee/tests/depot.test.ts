import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { depuisTexte, depuisZip, titreDe } from '@/features/equipe/depot'
import { actionsDocument, aVerifier, controler, FICHE_VIDE } from '@/features/equipe/documents'
import { lireZip } from '@/features/equipe/zip'

function archive(fichiers: Record<string, string>) {
  const d = mkdtempSync(`${tmpdir()}/neka-zip-`)
  for (const [n, t] of Object.entries(fichiers)) { mkdirSync(`${d}/c/${n}`.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(`${d}/c/${n}`, t) }
  execFileSync('python3', ['-I', '-c', 'import shutil,sys;shutil.make_archive(sys.argv[1],"zip",sys.argv[2])', `${d}/a`, `${d}/c`]); return new Blob([readFileSync(`${d}/a.zip`)])
}
const MD = '# Série de probabilités\n\nConsignes communes.\n\n## Exercice 1\n\nOn lance un dé.\n\n![Arbre](figures/arbre 1.png)\n\n## Exercice 2\n\nOn tire une boule. ![[urne.png]]\n'
describe('dépôt', () => {
  it('ouvre un .zip, découpe le texte et relie ses images', async () => {
    const [d, ...reste] = depuisZip(await lireZip(archive({ 'td/serie.md': MD.replace('(figures/arbre 1.png)', '(<figures/arbre 1.png>)'), 'td/figures/arbre 1.png': 'A'.repeat(500), 'td/urne.png': 'B', 'td/README.md': 'à ignorer' })))
    expect(reste).toEqual([]); expect(d.titre).toBe('Série de probabilités'); expect(d.exercices).toHaveLength(2); expect(d.manquantes).toEqual([])
    expect(d.images.map((i) => [i.nom, i.octets.length])).toEqual([['arbre-1.png', 500], ['urne.png', 1]])
    expect(d.exercices[0].markdown).toContain('![Arbre](images/arbre-1.png)'); expect(d.exercices[1].markdown).toContain('![Figure](images/urne.png)')
  })
  it('signale une image absente sans perdre le texte', () => { const d = depuisTexte('Texte ![x](images/perdue.png) suite'); expect(d.manquantes).toEqual(['perdue.png']); expect(d.exercices[0].markdown).toContain('suite') })
  it('reprend un paquet déjà découpé, refuse un paquet non publiable', async () => {
    const p = { version: 1, document: { titre: 'Sujet blanc', annees: [2024] }, exercices: [{ numero: 1, libelle: 'Exercice 1', markdown: 'Énoncé' }] }
    expect(depuisZip(await lireZip(archive({ 'p/exercices.json': JSON.stringify(p) })))[0]).toMatchObject({ titre: 'Sujet blanc', annee: 2024, exercices: [{ libelle: 'Exercice 1' }] })
    const l = await lireZip(archive({ 'p/exercices.json': JSON.stringify({ ...p, document: { ...p.document, publiable: false } }) })); expect(() => depuisZip(l)).toThrow('non publiable')
  })
  it('refuse un fichier qui n’est pas une archive', async () => { await expect(lireZip(new Blob(['pas un zip, juste un texte assez long']))).rejects.toThrow('archive') })
  it('donne un titre, même sans titre dans le texte', () => { expect(titreDe('## Exercice 1\ntexte', 'dossier/composition_maths.md')).toBe('composition maths') })
})
describe('circuit', () => {
  const admin = { id: 'a', nom: 'A', role: 'admin' as const, permissions: [] }
  it('l’auteur, même administrateur, ne relit pas et ne publie pas', () => {
    for (const etat of ['submitted', 'review_pedagogy', 'review_rights', 'approved'] as const) { expect(actionsDocument({ etat, auteurs: ['a'], genre: 'examen' }, admin)).toEqual([]); expect(actionsDocument({ etat, auteurs: ['b'], genre: 'examen' }, admin).length).toBeGreaterThan(0) }
  })
  it('dit ce qui manque sur la fiche et bloque un texte illisible', async () => {
    expect(aVerifier(FICHE_VIDE, ['x'])).toEqual(['classe à choisir', 'matière à choisir', 'droits à vérifier', '1 image(s) absente(s)'])
    const c = await controler('quiz', '', [{ titre: 'Q1', markdown: 'Sans choix ![a](images/z.png) $\\frac{1$', corrige: '' }], []); expect(c.bloque).toHaveLength(2); expect(c.attention).toHaveLength(1)
  })
})

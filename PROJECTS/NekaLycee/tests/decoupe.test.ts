import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { decouper, morceaux } from '@/features/equipe/decoupe'

// CAS : autre fichier produit par tests/decoupe-cas.py, par exemple sur tout un corpus.
const cas = JSON.parse(readFileSync(process.env.CAS ?? 'tests/decoupe.cas.json', 'utf8')) as { texte: string; methode: string; alertes: string[]; exercices: unknown[] }[]
const simple = (a: string[]) => a.map((x) => x.replace(/ : .*/, '')).sort()
it(`découpe comme la version Python (${cas.length} textes)`, () => {
  const ecarts = cas.flatMap((c, i) => { const d = decouper(c.texte), a = JSON.stringify([d.methode, simple(d.alertes), d.exercices.map((e) => [e.numero, e.libelle, e.debut, e.fin, e.epreuve])]), b = JSON.stringify([c.methode, simple(c.alertes), c.exercices]); return a === b ? [] : [`${i} : ${a.slice(0, 300)}\n  attendu ${b.slice(0, 300)}`] })
  expect(ecarts.length, ecarts.slice(0, 4).join('\n')).toBe(0)
})
it('ne perd aucune ligne', () => {
  for (const c of cas) { const m = morceaux(decouper(c.texte)), sans = (t: string) => t.replace(/<!-- page \d+ -->/g, '').replace(/\s+/g, ''); expect(sans(m.consignes + m.exercices.map((e) => e.markdown).join(''))).toBe(sans(c.texte)) }
})

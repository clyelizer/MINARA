// Range les chapitres rédigés un par un dans contenu/<matière>.json, dans l'ordre du référentiel.
// Usage : node scripts/assembler.mjs <dossier des lots>. Un chapitre déjà présent est remplacé, le reste est gardé.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
const lots = process.argv[2], lire = (p) => JSON.parse(readFileSync(p, 'utf8'))
const ref = lire('src/data/referentiel.json')
// Mêmes chapitres dans deux séries : le cours est repris, seuls les identifiants changent.
const JUMELLES = { 'TERM-TLL-philosophie': 'TERM-TAL-philosophie', 'TERM-TLL-francais': 'TERM-TAL-francais' }
const recus = new Map()
for (const d of readdirSync(lots, { withFileTypes: true }).filter((x) => x.isDirectory() && ref.matieres.some((m) => m.id === x.name))) {
  const l = readdirSync(`${lots}/${d.name}`).filter((f) => f.endsWith('.json')).sort().map((f) => lire(`${lots}/${d.name}/${f}`))
  recus.set(d.name, l); const j = JUMELLES[d.name]
  if (j) recus.set(j, JSON.parse(JSON.stringify(l).replaceAll(d.name, j)))
}
mkdirSync('recherche/sources-des-cours', { recursive: true })
for (const [id, l] of recus) {
  const m = ref.matieres.find((x) => x.id === id), rang = new Map(m.modules.flatMap((x) => x.chapitres).map((c, i) => [c.id, i]))
  const p = `contenu/${id}.json`, avant = existsSync(p) ? lire(p) : { matiere: id, fiches: [], quiz: [], sujets: [] }
  const neufs = new Set(l.flatMap((x) => [...x.fiches, ...x.quiz]).map((x) => x.chapitre ?? x.id))
  const garder = (x) => !neufs.has(x.chapitre ?? x.id), ordre = (a, b) => (rang.get(a.chapitre) ?? 99) - (rang.get(b.chapitre) ?? 99)
  const o = { matiere: id, fiches: [...avant.fiches.filter(garder), ...l.flatMap((x) => x.fiches)].sort(ordre), quiz: [...avant.quiz.filter(garder), ...l.flatMap((x) => x.quiz)].sort(ordre), sujets: avant.sujets ?? [] }
  writeFileSync(p, JSON.stringify(o, null, 1) + '\n')
  const s = [...new Map(l.flatMap((x) => (x.sources ?? []).map(([fait, url]) => [fait + url, { fait, url }]))).values()]
  if (s.length) writeFileSync(`recherche/sources-des-cours/${id}.sources`, s.map((x) => `${x.fait}\t${x.url}`).join('\n') + '\n')
  console.log(`${id} : ${l.length} chapitres, ${o.fiches.length} fiches, manquent ${[...rang.keys()].filter((c) => !o.fiches.some((f) => f.chapitre === c)).length}`)
}

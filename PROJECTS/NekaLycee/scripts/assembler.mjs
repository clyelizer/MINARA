// Range les chapitres rédigés un par un dans contenu/<matière>.json, dans l'ordre du référentiel.
// Usage : node scripts/assembler.mjs <dossier des lots>. Un chapitre déjà présent est remplacé, le reste est gardé.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
const lots = process.argv[2], lire = (p) => JSON.parse(readFileSync(p, 'utf8'))
const ref = lire('src/data/referentiel.json')
// Mêmes chapitres dans deux séries : le cours est repris, seuls les identifiants changent.
const JUMELLES = { 'TERM-TLL-philosophie': 'TERM-TAL-philosophie', 'TERM-TLL-francais': 'TERM-TAL-francais' }
// Faits gardés de mémoire par la relecture : <lots>/relu-*/a-verifier.json. Ils sont affichés sous chaque leçon du chapitre.
const doutes = new Map()
for (const d of readdirSync(lots).filter((x) => x.startsWith('relu-') && existsSync(`${lots}/${x}/a-verifier.json`))) for (const { fichier, fait } of lire(`${lots}/${d}/a-verifier.json`)) doutes.set(fichier, [...(doutes.get(fichier) ?? []), fait])
// Mêmes notions, mais aucun chapitre recensé pour la série d'arrivée : le cours est repris comme cours général.
const REPRISES = [
  [/^TERM-TLL-philosophie-m(2-technique|1-technique|2-lhomme|2-epistem)/, 'TERM-TLL-philosophie', ['TERM-TSE-philosophie', 'TERM-TSEXP-philosophie', 'TERM-TSECO-philosophie', 'TERM-TSS-philosophie']],
  [/^TERM-TSEXP-svt-m(1|2-(support|transmission|expression|brassage|diversite|genetique))/, 'TERM-TSEXP-svt', ['TERM-TSE-geologie-et-biologie']],
  [/^TERM-TSE-physique-/, 'TERM-TSE-physique', ['TERM-TSEXP-physique-chimie']],
  [/^TERM-TLL-mathematiques-/, 'TERM-TLL-mathematiques', ['TERM-TSS-mathematiques', 'TERM-TAL-mathematiques']],
  [/^TERM-TSE-chimie/, 'TERM-TSE-chimie', ['TERM-TSEXP-physique-chimie']],
  [/^TERM-TSECO-anglais-/, 'TERM-TSECO-anglais', ['TERM-TSE-langue-vivante-1', 'TERM-TSEXP-langue-vivante-1', 'TERM-TSS-langue-vivante-1', 'TERM-TLL-anglais', 'TERM-TAL-langue-vivante-1']],
  [/^TERM-TSS-histoire-/, 'TERM-TSS-histoire', ['TERM-TLL-histoire-geographie', 'TERM-TAL-histoire-geographie']],
  [/^TERM-TSS-geographie/, 'TERM-TSS-geographie', ['TERM-TSECO-geographie', 'TERM-TLL-histoire-geographie', 'TERM-TAL-histoire-geographie']],
  [/--f-(mali-|methodes-geographie|afrique-ouest)/, 'TERM-TSS-geographie', ['10E-COM-histoire-geographie', '11E-L-histoire-geographie', '11E-SES-histoire-geographie', '11E-S-histoire-geographie']],
  [/^TERM-TLL-francais-/, 'TERM-TLL-francais', ['TERM-TSS-francais']],
  [/^11E-L-philosophie/, '11E-L-philosophie', ['11E-SES-philosophie']],
  [/^TERM-TSS-education/, 'TERM-TSS-education-civique-et-morale', ['TERM-TLL-education-civique-et-morale', 'TERM-TAL-education-civique-et-morale']],
]
const titres = new Map(ref.matieres.flatMap((m) => m.modules.flatMap((x) => x.chapitres.map((c) => [c.id, c.titre]))))
const recus = new Map()
for (const d of readdirSync(lots, { withFileTypes: true }).filter((x) => x.isDirectory() && ref.matieres.some((m) => m.id === x.name))) {
  const l = readdirSync(`${lots}/${d.name}`).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const x = lire(`${lots}/${d.name}/${f}`), v = doutes.get(`${d.name}/${f}`)
    return v ? { ...x, fiches: x.fiches.map((y) => ({ ...y, a_verifier: v })) } : x
  })
  recus.set(d.name, l); const j = JUMELLES[d.name]
  if (j) recus.set(j, JSON.parse(JSON.stringify(l).replaceAll(d.name, j)))
}
for (const [filtre, de, vers] of REPRISES) for (const v of vers) {
  const l = (recus.get(de) ?? []).filter((x) => filtre.test(x.fiches[0].chapitre ?? de) || filtre.test(x.fiches[0].id)); if (!l.length) continue
  const general = (x) => { const { chapitre, ...r } = x; return { ...r, groupe: titres.get(chapitre) ?? r.groupe } }
  recus.set(v, [...(recus.get(v) ?? []), ...l.map((x) => ({ ...x, fiches: x.fiches.map(general), quiz: x.quiz.map(general) })).map((x) => JSON.parse(JSON.stringify(x).replaceAll(`${de}--`, `${v}--`)))])
}
// Sujets : <lots>/sujets/<matière>.json. Repris seulement là où tous les cours de la matière sont repris aussi.
const SUJETS_REPRIS = { 'TERM-TLL-philosophie': ['TERM-TAL-philosophie'], 'TERM-TLL-francais': ['TERM-TAL-francais', 'TERM-TSS-francais'], 'TERM-TSE-physique': ['TERM-TSEXP-physique-chimie'], 'TERM-TSE-chimie': ['TERM-TSEXP-physique-chimie'], 'TERM-TLL-mathematiques': ['TERM-TSS-mathematiques', 'TERM-TAL-mathematiques'], 'TERM-TSECO-anglais': ['TERM-TSE-langue-vivante-1', 'TERM-TSEXP-langue-vivante-1', 'TERM-TSS-langue-vivante-1', 'TERM-TLL-anglais', 'TERM-TAL-langue-vivante-1'], 'TERM-TSS-histoire': ['TERM-TLL-histoire-geographie', 'TERM-TAL-histoire-geographie'], 'TERM-TSS-geographie': ['TERM-TSECO-geographie', 'TERM-TLL-histoire-geographie', 'TERM-TAL-histoire-geographie'], '11E-L-philosophie': ['11E-SES-philosophie'] }
const sujetsDe = new Map()
for (const f of existsSync(`${lots}/sujets`) ? readdirSync(`${lots}/sujets`).sort() : []) {
  const { matiere, sujets } = lire(`${lots}/sujets/${f}`)
  for (const v of [matiere, ...(SUJETS_REPRIS[matiere] ?? [])]) sujetsDe.set(v, [...(sujetsDe.get(v) ?? []), ...sujets.map((s) => ({ ...s, id: s.id.replace(`${matiere}--s-`, v === matiere ? `${v}--s-` : `${v}--s-${matiere.split('-').pop()}-`) }))])
}
// Sujets du bac recopiés : <lots>/bac/<n'importe quel nom>.json, avec « aussi » pour les autres séries qui ont eu la même épreuve.
for (const f of existsSync(`${lots}/bac`) ? readdirSync(`${lots}/bac`).filter((x) => x.endsWith('.json')).sort() : []) {
  const { matiere, aussi = [], sujets } = lire(`${lots}/bac/${f}`)
  for (const v of [matiere, ...aussi]) sujetsDe.set(v, [...(sujetsDe.get(v) ?? []), ...sujets.map((s) => ({ ...s, id: s.id.replace(`${matiere}--s-`, `${v}--s-`) }))])
}
if (existsSync(`${lots}/bac/annales`)) cpSync(`${lots}/bac/annales`, 'public/annales', { recursive: true })
for (const v of sujetsDe.keys()) if (!recus.has(v)) recus.set(v, [])
mkdirSync('recherche/sources-des-cours', { recursive: true })
for (const [id, l] of recus) {
  const m = ref.matieres.find((x) => x.id === id), rang = new Map(m.modules.flatMap((x) => x.chapitres).map((c, i) => [c.id, i]))
  const p = `contenu/${id}.json`, avant = existsSync(p) ? lire(p) : { matiere: id, fiches: [], quiz: [], sujets: [] }
  const neufs = new Set(l.flatMap((x) => [...x.fiches, ...x.quiz]).map((x) => x.chapitre ?? x.id))
  const garder = (x) => !neufs.has(x.chapitre ?? x.id) && !(x.groupe && l.some((y) => y.fiches[0].groupe === x.groupe)), ordre = (a, b) => (rang.get(a.chapitre) ?? 99) - (rang.get(b.chapitre) ?? 99)
  const o = { matiere: id, fiches: [...avant.fiches.filter(garder), ...l.flatMap((x) => x.fiches)].sort(ordre), quiz: [...avant.quiz.filter(garder), ...l.flatMap((x) => x.quiz)].sort(ordre), sujets: [...new Map([...(avant.sujets ?? []), ...(sujetsDe.get(id) ?? [])].map((s) => [s.id, s])).values()] }
  writeFileSync(p, JSON.stringify(o, null, 1) + '\n')
  const s = [...new Map(l.flatMap((x) => (x.sources ?? []).map(([fait, url]) => [fait + url, { fait, url }]))).values()]
  if (s.length) writeFileSync(`recherche/sources-des-cours/${id}.sources`, s.map((x) => `${x.fait}\t${x.url}`).join('\n') + '\n')
  console.log(`${id} : ${l.length} chapitres, ${o.fiches.length} fiches, manquent ${[...rang.keys()].filter((c) => !o.fiches.some((f) => f.chapitre === c)).length}`)
}

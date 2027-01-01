// Envoie des documents préparés dans la base. Par défaut : simulation, rien n'est écrit.
//   node --env-file=… scripts/importer-documents.mjs paquet <dossier> <classement.json> [--appliquer]
//   node --env-file=… scripts/importer-documents.mjs sujets <copie d'une version 0.10 : contenu/ et public/annales/> [--appliquer]
// ADRESSE_BASE (par défaut la base de ce PC) et CLE_SERVICE viennent de l'environnement, jamais du dépôt.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
const [mode, ...reste] = process.argv.slice(2), appliquer = process.argv.includes('--appliquer')
const ADRESSE = process.env.ADRESSE_BASE ?? 'http://localhost:8020', CLE = process.env.CLE_SERVICE
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(ADRESSE) && !process.argv.includes('--base-en-ligne')) throw new Error('Base en ligne : ajoutez --base-en-ligne, après accord.')
const lire = (p) => JSON.parse(readFileSync(p, 'utf8'))
const ref = lire('src/data/referentiel.json'), matieres = new Map(ref.matieres.map((m) => [m.id, m]))
const norme = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** Largeur et hauteur lues dans les premiers octets. */
export function taille(b) {
  if (b.toString('latin1', 0, 4) === '\x89PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)]
  if (b.toString('latin1', 8, 12) === 'WEBP') {
    const f = b.toString('latin1', 12, 16)
    if (f === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
    if (f === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)] }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  }
  for (let i = 2; b[0] === 0xff && b[1] === 0xd8 && i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
  throw new Error('image illisible')
}
function image(chemin, description = '') {
  const b = readFileSync(chemin), [largeur, hauteur] = taille(b)
  if (b.length > 5e6) throw new Error(`image trop lourde ${chemin}`)
  return { nom: basename(chemin), base64: b.toString('base64'), largeur, hauteur, description }
}
const citees = (t) => [...new Set([...t.matchAll(/!\[[^\]]*\]\(images\/([^)\s]+)\)/g)].map((m) => m[1]))]

// Une matière du document ne se place que si la classe n'a qu'une possibilité. Sinon, à choisir à l'écran.
const NOMS = { maths: ['mathematiques'], physique: ['physique', 'physique-chimie'], chimie: ['chimie', 'physique-chimie'], svt: ['svt'], philosophie: ['philosophie'], anglais: ['anglais'], francais: ['francais'], histoire: ['histoire', 'histoire-geographie'], geographie: ['geographie', 'histoire-geographie'], economie: ['economie'] }
const placeDe = (classe, m) => (NOMS[m] ?? []).map((x) => `${classe}-${x}`).find((x) => matieres.has(x))
// Thèmes du lot dont le chapitre du programme est le même sujet, sous un autre nom. Les autres restent une indication.
const MEMES = { 'divisibilite et congruences': ['arithmetique'], integrales: ['primitives et integration', 'primitive et integration'], 'etudes de fonctions': ['fonctions numeriques d une variable reelle', 'fonctions numeriques'], 'limites et continuite': ['fonctions numeriques d une variable reelle', 'fonctions numeriques'], derivation: ['fonctions numeriques d une variable reelle', 'fonctions numeriques'],
  probabilites: ['denombrement et probabilites'], suites: ['suites numeriques'], barycentres: ['calculs barycentriques'], 'interferences et diffraction': ['optique physique'] }
function chapitresDe(theme, places) {
  if (!theme) return []
  const noms = [norme(theme), ...(MEMES[norme(theme)] ?? [])]
  return places.flatMap((p) => matieres.get(p).modules.flatMap((x) => x.chapitres).filter((c) => noms.includes(norme(c.titre))).map((c) => c.id))
}

function duPaquet(dossier, classement) {
  const TYPES = { cours: 'lecon', resume: 'lecon', exercices: 'exercice', exercices_corriges: 'exercice', annales: 'examen', sujet: 'examen', sujet_corrige: 'examen', corrige: 'examen' }
  return readdirSync(dossier).sort().map((d) => {
    const p = lire(join(dossier, d, 'exercices.json')), D = p.document, c = classement[D.id]
    if (p.version !== 1) throw new Error(`${d} : version de paquet inconnue`)
    if (!D.publiable || !c) return { refus: D.publiable ? 'classement absent' : 'non publiable', titre: D.titre }
    const verifier = [...c.a_verifier], etranger = verifier.some((x) => /autre pays/.test(x))
    const classes = c.classes, places = [...new Set(classes.flatMap((k) => c.matieres.map((m) => placeDe(k, m)).filter(Boolean)))]
    if (classes.length && c.matieres.some((m) => !classes.every((k) => placeDe(k, m)))) verifier.push('matière à choisir')
    if (c.type === 'corrige') verifier.push('corrigé à relier à son sujet')
    verifier.push('droits à vérifier')
    const type = etranger ? 'exercice' : (TYPES[c.type] ?? 'exercice') === 'examen' && D.contexte !== 'bac' ? 'devoir' : TYPES[c.type] ?? 'exercice'
    let consignes = p.entete ?? '', exercices = p.exercices.map((e) => {
      const m = classes.map((k) => placeDe(k, e.matiere)).filter(Boolean)
      return { stable: e.id, epreuve: e.epreuve ?? 1, numero: String(e.numero ?? ''), libelle: e.libelle ?? '', markdown: e.markdown, chapitres: chapitresDe(e.chapitre, m.length ? m : places), indice: [e.matiere, e.domaine, e.chapitre].filter(Boolean).join(' / ') }
    }).filter((e) => e.markdown.trim())
    if (!exercices.length) { exercices = [{ stable: `${D.id}-entier`, libelle: type === 'lecon' ? 'Leçon' : 'Document entier', markdown: consignes }]; consignes = '' }
    const noms = citees([consignes, ...exercices.map((e) => e.markdown)].join('\n')), absentes = noms.filter((n) => !existsSync(join(dossier, d, 'images', n)))
    if (absentes.length) verifier.push(`${absentes.length} image(s) absente(s)`)
    const annees = c.annees ?? []
    return { titre: D.titre, x: {
      ref: D.id, etat: 'brouillon', methode: p.methode, moteur: String(p.moteur ?? ''), alertes: p.alertes ?? [], consignes, exercices, images: noms.filter((n) => !absentes.includes(n)).map((n) => image(join(dossier, d, 'images', n))),
      fiche: { type, titre: D.titre, classes, matieres: places, chapitres: [...new Set(exercices.flatMap((e) => e.chapitres ?? []))], indice: c.matieres.join(', '), annee: annees.length === 1 ? String(annees[0]) : '', lycee: D.contexte === 'lycee' ? D.ecole ?? '' : '', origine: D.emplacement, droits: 'unknown', a_verifier: verifier },
    } }
  })
}

const cellule = (t) => (t ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ')
const paragraphes = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean).join('\n\n')
/** Les sujets du bac recopiés d'une source, que l'application montrait déjà. Énoncés seuls : leurs corrigés n'étaient pas ceux de la source. */
function desSujets(dossier) {
  const groupes = new Map()
  for (const f of readdirSync(join(dossier, 'contenu')).filter((x) => x.endsWith('.json')).sort()) {
    const l = lire(join(dossier, 'contenu', f))
    for (const s of l.sujets ?? []) {
      if (!s.source) continue
      const images = [], exercices = s.exercices.map((e, i) => ({ stable: '', libelle: e.titre.slice(0, 80), titre: e.titre, markdown: [paragraphes(e.enonce), e.formule && `$$${e.formule}$$`,
        ...(e.tableaux ?? []).map((t) => [t.entetes, t.entetes.map(() => '---'), ...t.lignes].map((r) => `| ${r.map(cellule).join(' | ')} |`).join('\n')),
        ...(e.figures ?? []).map((g) => { images.push([join(dossier, 'public', g.src), g.alt]); return `![${g.alt.replace(/[[\]\n]/g, ' ')}](images/${basename(g.src)})` }),
        ...e.questions.map((q) => paragraphes(q.enonce))].filter(Boolean).join('\n\n'), numero: String(i + 1) }))
      const consignes = (s.consignes ?? []).join('\n\n'), cle = createHash('sha256').update(JSON.stringify([s.source.url, consignes, exercices.map((e) => [e.titre, e.markdown])])).digest('hex')
      const g = groupes.get(cle) ?? { s, consignes, exercices, images, ids: [], classes: [], places: [] }
      g.ids.push(s.id); g.classes.push(matieres.get(l.matiere).classe); g.places.push(l.matiere); groupes.set(cle, g)
    }
  }
  return [...groupes.values()].map((g) => {
    const t = g.consignes, h = /(?<!\d)([1-6])\s*(?:heures?|h)\b(?:\s*(\d{2}))?/.exec(t), k = /coefficient\s*:?\s*(\d+(?:[.,]\d)?)/i.exec(t), mois = /session (?:d[eu’' ]+\s*)?(juin|juillet|août|septembre|octobre|normale|de remplacement)/i.exec(t)
    return { titre: g.s.titre, x: {
      ref: `bac-${createHash('sha256').update(g.ids[0]).digest('hex').slice(0, 10)}`, etat: 'en_ligne', methode: 'reprise', moteur: '', alertes: [], anciennes_adresses: g.ids, consignes: t,
      exercices: g.exercices.map((e, i) => ({ ...e, stable: `${g.ids[0]}-${i + 1}` })), images: [...new Map(g.images)].map(([p, d]) => image(p, d)),
      fiche: { type: 'examen', titre: g.s.titre, classes: g.classes, matieres: g.places, chapitres: [], annee: String(g.s.annee), session: mois?.[1] ?? '', duree: h ? String(+h[1] * 60 + +(h[2] ?? 0)) : '', coefficient: k ? k[1].replace(',', '.') : '', origine: g.s.source.nom, url: g.s.source.url, droits: 'unknown', a_verifier: ['droits à vérifier', 'corrigé à venir'] },
    } }
  })
}

const lot = mode === 'paquet' ? duPaquet(reste[0], lire(reste[1])) : mode === 'sujets' ? desSujets(reste[0]) : (() => { throw new Error('mode attendu : paquet ou sujets') })()
const bons = lot.filter((d) => d.x), compte = (f) => bons.reduce((r, d) => { for (const k of [f(d.x)].flat()) r[k] = (r[k] ?? 0) + 1; return r }, {})
for (const d of bons) d.x.empreinte = createHash('sha256').update(JSON.stringify(d.x)).digest('hex')
console.log(JSON.stringify({ documents: bons.length, refus: lot.filter((d) => d.refus), exercices: bons.reduce((n, d) => n + d.x.exercices.length, 0), avec_chapitre: bons.reduce((n, d) => n + d.x.exercices.filter((e) => e.chapitres?.length).length, 0), images: bons.reduce((n, d) => n + d.x.images.length, 0),
  types: compte((x) => x.fiche.type), classes: compte((x) => (x.fiche.classes.length ? x.fiche.classes : 'à choisir')), a_verifier: compte((x) => x.fiche.a_verifier), decoupe_sans_alerte: bons.filter((d) => !d.x.alertes.length).length }, null, 1))
if (!appliquer) console.log('Simulation : rien n’a été écrit. Ajoutez --appliquer pour envoyer.')
else {
  const bilan = {}, file = [...bons]
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let d; (d = file.shift());) {
      const r = await fetch(`${ADRESSE}/rest/v1/rpc/import_document`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CLE, Authorization: `Bearer ${CLE}` }, body: JSON.stringify({ p: d.x }) })
      const t = await r.text(), k = r.ok ? JSON.parse(t) : 'erreur'; if (!r.ok) console.error(d.titre, t.slice(0, 300)); bilan[k] = (bilan[k] ?? 0) + 1
    }
  }))
  console.log(bilan); if (bilan.erreur) process.exitCode = 1
}

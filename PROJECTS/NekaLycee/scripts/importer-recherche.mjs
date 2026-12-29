// Transforme recherche/*/*.json en src/data/imports.json. Usage : node scripts/importer-recherche.mjs
// Ne reprend que des liens : aucun document n'est recopié. Une source tierce n'est jamais classée officielle.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
const lire = (p) => JSON.parse(readFileSync(p, 'utf8'))
const ref = lire('src/data/referentiel.json'), places = lire('scripts/rattachements.json')
const n = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const TYPE = { sujet_bac: 'exam', bac_blanc: 'exam', corrige: 'correction', composition: 'assignment', devoir: 'assignment', serie_exercices: 'exercise', exam: 'exam', assignment: 'assignment', exercise: 'exercise', course: 'course', correction: 'correction', video: 'video' }
const SERIES = { TSS: 'TERM-TSS', SS: 'TERM-TSS', TLL: 'TERM-TLL', LL: 'TERM-TLL', TAL: 'TERM-TAL', TSECO: 'TERM-TSECO', SECO: 'TERM-TSECO', TSE: 'TERM-TSE', TSEXP: 'TERM-TSEXP' }
const ONZE = { L: '11E-L', SES: '11E-SES', S: '11E-S' }
function classes(x) {
  if (/^10/.test(x.classe ?? x.classes[0])) return ['10E-COM']
  const communes = (x.remarque ?? '').match(/(?:communes?|applicable à|valable|cible)\s[^.)]*/gi)?.join(' ') ?? ''
  const mots = `${x.serie ?? ''} ${x.titre} ${communes}`.replace(/TS[ -]?ECO/gi, 'TSECO').toUpperCase().split(/[^A-Z]+/)
  const onze = /^11/.test(x.classe ?? x.classes[0]), table = onze ? ONZE : SERIES
  return [...new Set([...(x.classes ?? []), ...mots.map((m) => table[m]).filter(Boolean)])]
}
const ALIAS = { 'anglais-lv1': ['anglais', 'langue-vivante-1'], 'biologie-geologie': ['svt', 'geologie-et-biologie'], anglais: ['anglais', 'langue-vivante-1'], litterature: ['francais'], 'biologie-svt': ['svt', 'geologie-et-biologie'], svt: ['svt', 'geologie-et-biologie'], biologie: ['svt', 'geologie-et-biologie'], geologie: ['svt', 'geologie-et-biologie'], histoire: ['histoire', 'histoire-geographie'], geographie: ['geographie', 'histoire-geographie'], 'histoire-geographie': ['histoire-geographie', 'histoire', 'geographie'], comptabilite: ['comptabilite-et-commerce'], 'comptabilite-commerce': ['comptabilite-et-commerce'] }
function matieres(c, x) {
  const cles = ref.matieres.filter((m) => m.classe === c).map((m) => m.id), id = (s) => `${c}-${s}`, nom = n(x.matiere)
  const trouve = (l) => l.map(id).filter((i) => cles.includes(i))
  if (/^physique|^chimie|^sciences-physiques/.test(nom)) {
    const deux = trouve(['physique-chimie']); if (deux.length) return deux
    const t = n(`${x.titre} ${nom === 'physique-chimie' ? '' : nom}`)
    const un = trouve([/physique/.test(t) && 'physique', /chimie/.test(t) && 'chimie'].filter(Boolean))
    return un.length ? un : trouve(['physique', 'chimie'])
  }
  return trouve(ALIAS[nom] ?? [nom])
}
const vus = new Map(), sortie = [], perdus = []
const connus = new Set([...readFileSync('src/data/ressources.ts', 'utf8').matchAll(/url: '(https:[^']+)'/g)].map((m) => m[1]))
for (const d of readdirSync('recherche').sort()) for (const f of readdirSync(`recherche/${d}`).filter((x) => x.endsWith('.json')).sort()) {
  const p = `recherche/${d}/${f}`
  for (const x of lire(p)) {
    const ajouter = (url, type, id, titre) => {
      const u = new URL(url.replace('://www.bkalan.ml', '://bkalan.ml'))
      if (u.protocol !== 'https:') { perdus.push(`${titre} : adresse non sécurisée`); return }
      if (connus.has(u.href)) return
      const cl = classes(x).filter((c) => type !== 'exam' || c.startsWith('TERM')); const ma = cl.flatMap((c) => matieres(c, x))
      if (!cl.length || !ma.length) { perdus.push(`${x.id ?? ''} ${x.titre} (${x.matiere})`); return }
      const deja = vus.get(u.href)
      if (deja) { // Un même lien cité pour plusieurs classes : une seule fiche, toutes les classes.
        deja.matieres = [...new Set([...deja.matieres, ...ma])]; deja.classes = [...new Set([...deja.classes, ...cl.filter((c) => ma.some((m) => m.startsWith(`${c}-`)))])]
        deja.chapitres = (places[u.href] ?? []).filter((k) => deja.matieres.some((m) => k.startsWith(`${m}-m`)))
        return
      }
      const chap = (places[u.href] ?? []).filter((k) => ma.some((m) => k.startsWith(`${m}-m`)))
      const pays = x.pays && x.pays !== 'Mali' ? x.pays : undefined
      sortie.push({ id: n(id ?? `${type}-${u.host}-${u.searchParams.get('v') ?? u.pathname.split('/').pop()}`), titre, type, classes: cl.filter((c) => ma.some((m) => m.startsWith(`${c}-`))), matieres: ma, chapitres: chap, auteur: (x.chaine ?? x.auteur_ou_site ?? x.auteur).replace(/\s*[(/].*$/, '').replace('Ecoles au Mali', 'Écoles au Mali').replace('Ecoles Au Mali', 'Écoles au Mali'),
        ...(x.annee && { annees: String(x.annee) }), ...(pays && { pays }), ...(x.duree && { duree: x.duree }), ...(x.langue && x.langue !== 'fr' && { langue: x.langue }),
        source: /bkalan/.test(u.host) || x.type_source === 'community' ? 'community' : 'independent_educational', acces: x.acces ?? 'free',
        corrige: type === 'correction' || x.url_corrige ? 'origine_non_verifiee' : 'non', controle: x.date_verification ?? x.controle, url })
      vus.set(u.href, sortie.at(-1))
    }
    const propre = x.titre.replace(/^CORRIGÉ : /, '').replace(/^Baccalauréat (malien|Malien|Général)?,?\s*/i, 'Bac ').replace(/^BAC /, 'Bac ').replace(/ — /g, ', ').replace(/\s*\((MathsTICE|2016-2017)[^)]*\)/g, '').replace(/^Correction\s*[:-]?\s*(?=corrig)/i, '').replace(/^Corrigé\s+/, '').replace(/( \(corrigé\))+$/, '').replace(/\s+/g, ' ').trim()
    const court = () => classes(x).map((c) => ref.classes.find((k) => k.id === c).court).join(', ')
    const type = f === 'videos.json' ? 'video' : TYPE[x.type]
    const bac = /^(sujet_bac|corrige|exam|correction)$/.test(x.type) && !/blanc/i.test(x.titre) && x.annee && /^Term/.test(x.classe ?? 'Term') ? `ac ${x.annee} : ${x.matiere.toLowerCase()} ${court()}${/malimath/i.test(x.titre) ? ' (Malimath)' : ''}` : ''
    if (!type) { perdus.push(`${x.id} type ${x.type}`); continue }
    ajouter(x.url, type, x.id, bac ? `${type === 'correction' ? 'Corrigé, b' : 'B'}${bac}` : type === 'correction' ? `Corrigé : ${propre}` : propre)
    if (x.url_corrige && x.url_corrige !== x.url) ajouter(x.url_corrige, 'correction', x.id && `${x.id}-corrige`, bac ? `Corrigé, b${bac}` : `Corrigé : ${propre}`)
  }
}
// Deux fichiers de même nom dans des dossiers différents gardent chacun leur identifiant.
const ids = new Set()
for (const s of sortie) { const base = s.id; for (let k = 2; ids.has(s.id); k++) s.id = `${base}-${k}`; ids.add(s.id) }
// Un sujet connaît son corrigé quand les deux portent le même titre.
for (const x of sortie.filter((s) => s.type === 'exam')) {
  const c = sortie.find((s) => s.type === 'correction' && s.titre === `Corrigé, b${x.titre.slice(1)}`)
  if (c) { x.corrige = 'origine_non_verifiee'; x.urlCorrige = c.url }
}
// Les sujets les plus récents d'abord.
sortie.sort((a, b) => Number(b.annees ?? 0) - Number(a.annees ?? 0))
writeFileSync('src/data/imports.json', JSON.stringify(sortie, null, 1) + '\n')
console.log(`${sortie.length} liens repris, ${perdus.length} laissés de côté`); perdus.forEach((x) => console.log('  ', x))

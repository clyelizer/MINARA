// Contrôle contenu/*.json et produit les deux index lus par l'application. Usage : node scripts/contenu.mjs
// S'arrête à la première série d'erreurs : un contenu mal formé n'entre pas dans l'application.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import katex from 'katex'
const lire = (p) => JSON.parse(readFileSync(p, 'utf8'))
const ref = lire('src/data/referentiel.json')
const matieres = new Map(ref.matieres.map((m) => [m.id, m]))
const erreurs = [], ids = new Set(), fiches = [], quiz = [], sujets = []
const non = (ou, quoi) => erreurs.push(`${ou} : ${quoi}`)
const formule = (ou, tex) => { if (/[\u0000-\u0009\u000b-\u001f]/.test(tex)) non(ou, `caractère invisible dans « ${tex} »`); try { katex.renderToString(tex, { throwOnError: true, strict: 'ignore' }) } catch (e) { non(ou, `formule illisible « ${tex} » (${e.message})`) } }
function texte(ou, t, mini = 1) {
  if (typeof t !== 'string' || t.trim().length < mini) return non(ou, 'texte absent ou trop court')
  if ((t.match(/\$/g) ?? []).length % 2) return non(ou, 'nombre impair de $')
  t.split(/\$([^$]+)\$/).forEach((s, i) => (i % 2 ? formule(ou, s) : /\\[a-z]+|\*\*|<\/?[a-z]/i.test(s) && non(ou, `code hors formule : « ${s.slice(0, 60)} »`)))
  if (/[\u0000-\u0008\u0009\u000b-\u001f]/.test(t)) non(ou, `caractère invisible, formule abîmée : « ${t.slice(0, 60)} »`)
  if (/https?:\/\//.test(t)) non(ou, 'pas de lien dans un texte')
}
const id = (ou, v, prefixe) => { if (typeof v !== 'string' || !v.startsWith(prefixe) || !/^[A-Za-z0-9-]+$/.test(v)) non(ou, `identifiant attendu : ${prefixe}…`); if (ids.has(v)) non(ou, `identifiant en double ${v}`); ids.add(v) }
const figures = (o, l) => { for (const g of l ?? []) { texte(`${o} figure`, g.alt, 15); if (!/^annales\/[a-z0-9-]+\.webp$/.test(g.src) || !existsSync(`${process.env.FIGURES ?? 'public'}/${g.src}`)) non(o, `figure introuvable ${g.src}`) } }
const BLOCS = ['titre', 'p', 'formule', 'retenir', 'definition', 'attention', 'liste', 'methode', 'tableau', 'exemple', 'exercice']
const plusieurs = (o, l, mini = 1) => (Array.isArray(l) && l.length ? l : [undefined]).forEach((t) => texte(o, t, mini))
// « --sujets --lot fichier… » contrôle des sujets seuls.
// « --lot fichier… » contrôle des brouillons d'un chapitre avant assemblage : rien n'est écrit, et un volume minimal est exigé.
const lots = process.argv.includes('--lot') ? process.argv.slice(process.argv.indexOf('--lot') + 1) : null
const mots = (x) => (typeof x === 'string' ? x.split(/\s+/).length : Array.isArray(x) ? x.reduce((s, y) => s + mots(y), 0) : x && typeof x === 'object' ? Object.values(x).reduce((s, y) => s + mots(y), 0) : 0)

for (const f of lots ?? readdirSync('contenu').filter((x) => x.endsWith('.json')).sort()) {
  let l; try { l = lire(lots ? f : `contenu/${f}`) } catch (e) { non(f, `JSON illisible (${e.message})`); continue }
  const m = matieres.get(l.matiere)
  if (!m || (!lots && f !== `${l.matiere}.json`)) { non(f, 'matière inconnue, ou nom de fichier différent'); continue }
  const chapitres = new Map(m.modules.flatMap((x) => x.chapitres).map((c) => [c.id, c]))
  const place = (ou, c) => { if (c !== undefined && !chapitres.has(c)) non(ou, `chapitre inconnu ${c}`) }
  if (lots && !process.argv.includes('--sujets')) {
    const n = mots(l.fiches?.map((x) => x.blocs)), ex = l.fiches?.flatMap((x) => x.blocs).filter((b) => b.t === 'exercice').length ?? 0, q = l.quiz?.reduce((s, x) => s + (x.questions?.length ?? 0), 0) ?? 0
    if (n < 2500) non(f, `trop court : ${n} mots, il en faut au moins 2 500`)
    if ((l.fiches?.length ?? 0) < 3) non(f, 'au moins 2 leçons et 1 feuille d’exercices')
    if (ex < 8) non(f, `${ex} exercices, il en faut au moins 8`)
    if (q < 10) non(f, `${q} questions de quiz, il en faut au moins 10`)
    if (/—|–/.test(JSON.stringify(l.fiches))) non(f, 'tiret long interdit')
    console.log(`${f} : ${l.fiches?.length} fiches, ${n} mots, ${ex} exercices, ${q} questions`)
  }
  for (const x of l.fiches ?? []) {
    const ou = `${f} > ${x.id}`
    id(ou, x.id, `${m.id}--f-`); place(ou, x.chapitre); texte(ou, x.titre, 4)
    if (!Array.isArray(x.blocs) || x.blocs.length < 4) { non(ou, 'au moins 4 blocs'); continue }
    x.blocs.forEach((b, i) => {
      const o = `${ou} bloc ${i + 1}`
      if (!BLOCS.includes(b.t)) return non(o, `type inconnu ${b.t}`)
      if (b.t === 'formule') formule(o, b.texte ?? ''); else if (b.t === 'liste') plusieurs(o, b.items); else if (b.t === 'methode') { texte(o, b.titre, 4); plusieurs(o, b.etapes) } else if (b.t === 'tableau') { if (!(b.entetes?.length >= 2 && b.lignes?.length && b.lignes.every((r) => r.length === b.entetes.length))) return non(o, 'tableau : même nombre de cases partout'); [...b.entetes.slice(1), ...b.lignes.flat()].forEach((t) => texte(o, t)) } else if (b.t === 'exemple' || b.t === 'exercice') { texte(o, b.enonce, 10); if (b.corrige !== undefined || !x.serie) plusieurs(o, typeof b.corrige === 'string' ? [b.corrige] : b.corrige); if (b.questions) plusieurs(o, b.questions, 2); if (b.titre !== undefined) texte(o, b.titre, 3); if (b.doute !== undefined) texte(o, b.doute, 5); figures(o, b.figures); if (b.niveau !== undefined && ![1, 2, 3].includes(b.niveau)) non(o, 'niveau 1, 2 ou 3') } else texte(o, b.texte)
    })
    if (!lots && !x.blocs.some((b) => b.t === 'exercice')) non(ou, 'au moins un exercice corrigé')
    if (x.a_verifier) plusieurs(`${ou} à vérifier`, x.a_verifier, 5)
    x.ressource = `r-${x.id}`
    fiches.push({ id: x.ressource, titre: x.titre, groupe: chapitres.get(x.chapitre)?.titre ?? x.groupe, type: 'course', classes: [m.classe], matieres: [m.id], chapitres: x.chapitre ? [x.chapitre] : [], auteur: 'NekaLycee', source: 'independent_educational', acces: 'free', corrige: 'oui', controle: x.redige_le ?? ref.verifie_le, interne: x.id, demo: true, serie: x.serie, octets: Buffer.byteLength(JSON.stringify(x)) })
  }
  for (const x of l.quiz ?? []) {
    const ou = `${f} > ${x.id}`
    id(ou, x.id, `${m.id}--q-`); place(ou, x.chapitre); texte(ou, x.titre, 4)
    if (!(x.questions?.length >= 4)) non(ou, 'au moins 4 questions')
    x.questions?.forEach((q, i) => {
      const o = `${ou} question ${i + 1}`
      texte(o, q.q, 8); texte(o, q.explication, 10); (q.choix ?? []).forEach((c) => texte(o, c))
      if (!(q.choix?.length >= 3 && q.choix.length <= 5) || new Set(q.choix).size !== q.choix.length) non(o, '3 à 5 choix, tous différents')
      if (!Number.isInteger(q.bonne) || q.bonne < 0 || q.bonne >= (q.choix?.length ?? 0)) non(o, 'indice de la bonne réponse invalide')
    })
    const places = x.questions?.map((q) => q.bonne) ?? []
    if (places.length > 3 && new Set(places).size === 1) non(ou, 'la bonne réponse est toujours à la même place')
    quiz.push({ id: x.id, titre: x.titre, ...(x.groupe && { groupe: x.groupe }), matiere: m.id, ...(x.chapitre && { chapitre: x.chapitre }), questions: x.questions?.length ?? 0 })
  }
  for (const x of l.sujets ?? []) {
    const ou = `${f} > ${x.id}`
    id(ou, x.id, `${m.id}--s-`); texte(ou, x.titre, 4)
    const attendu = m.classe.startsWith('TERM') ? ['Sujet d’entraînement', 'Sujet du bac'] : ['Devoir', 'Composition']
    if (x.type === 'Sujet du bac') { if (!(x.annee >= 1980 && x.annee <= 2026)) non(ou, 'année absente'); if (!/^https:\/\//.test(x.source?.url ?? '') || !x.source?.nom) non(ou, 'source absente') }
    if (x.consignes) plusieurs(`${ou} consignes`, x.consignes, 3)
    if (!attendu.includes(x.type)) non(ou, `type attendu : ${attendu.join(' ou ')}`)
    if (!(x.exercices?.length >= 1)) { non(ou, 'au moins un exercice'); continue }
    x.exercices.forEach((e, i) => {
      const o = `${ou} exercice ${i + 1}`
      texte(o, e.titre, 3); texte(o, e.enonce, 5); if (e.formule !== undefined) formule(o, e.formule)
      figures(o, e.figures)
      for (const g of e.tableaux ?? []) { if (!(g.entetes?.length >= 2 && g.lignes?.length && g.lignes.every((r) => r.length === g.entetes.length))) non(o, 'tableau : même nombre de cases partout'); else [...g.entetes, ...g.lignes.flat()].forEach((t) => t && texte(o, t)) }
      if (!(e.questions?.length >= 1)) return non(o, 'au moins une question')
      e.questions.forEach((q, j) => { texte(`${o} question ${j + 1}`, q.enonce, 5); if (!(q.corrige?.length >= 1)) return non(`${o} question ${j + 1}`, 'corrigé absent'); q.corrige.forEach((t) => texte(`${o} question ${j + 1}`, t)) })
    })
    sujets.push([x.id, x.titre, x.type, x.exercices.map((e) => [e.titre, e.questions.length]), ...(x.annee ? [x.annee, x.source.url] : [])])
  }
}
if (erreurs.length) { console.error(`${erreurs.length} erreur(s) :\n${erreurs.map((e) => `  ${e}`).join('\n')}`); process.exit(1) }
if (lots) { console.log('Aucune erreur de forme.'); process.exit(0) }
// Forme courte, car chaque téléphone charge cet index : voir src/data/ressources.ts.
const groupes = [...new Set(fiches.map((x) => x.groupe ?? ''))]
writeFileSync('src/data/contenu.index.json', JSON.stringify({ groupes, fiches: fiches.map((x) => [x.interne, x.titre, groupes.indexOf(x.groupe ?? ''), x.chapitres[0]?.slice(x.matieres[0].length + 1) ?? 0, x.controle, x.octets, ...(x.serie ? [1] : [])]), quiz }) + '\n')
// Seuls les titres et le nombre de questions : les énoncés se chargent avec la matière.
writeFileSync('src/data/contenu.sujets.json', JSON.stringify(sujets) + '\n')
const vides = ref.matieres.filter((m) => !fiches.some((x) => x.matieres.includes(m.id)))
console.log(`${fiches.length} fiches, ${quiz.length} quiz, ${sujets.length} sujets. Matières sans fiche rédigée : ${vides.length} sur ${ref.matieres.length}.`)
if (process.argv.includes('--manques')) vides.forEach((m) => console.log('  ', m.id))

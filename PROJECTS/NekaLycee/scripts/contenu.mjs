// Contrôle contenu/*.json et produit les deux index lus par l'application. Usage : node scripts/contenu.mjs
// S'arrête à la première série d'erreurs : un contenu mal formé n'entre pas dans l'application.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import katex from 'katex'
const lire = (p) => JSON.parse(readFileSync(p, 'utf8'))
const ref = lire('src/data/referentiel.json')
const matieres = new Map(ref.matieres.map((m) => [m.id, m]))
const erreurs = [], ids = new Set(), fiches = [], quiz = [], sujets = []
const non = (ou, quoi) => erreurs.push(`${ou} : ${quoi}`)
const formule = (ou, tex) => { try { katex.renderToString(tex, { throwOnError: true, strict: 'ignore' }) } catch (e) { non(ou, `formule illisible « ${tex} » (${e.message})`) } }
function texte(ou, t, mini = 1) {
  if (typeof t !== 'string' || t.trim().length < mini) return non(ou, 'texte absent ou trop court')
  if ((t.match(/\$/g) ?? []).length % 2) return non(ou, 'nombre impair de $')
  t.split(/\$([^$]+)\$/).forEach((s, i) => (i % 2 ? formule(ou, s) : /\\[a-z]+|\*\*|<\/?[a-z]/i.test(s) && non(ou, `code hors formule : « ${s.slice(0, 60)} »`)))
  if (/https?:\/\//.test(t)) non(ou, 'pas de lien dans un texte')
}
const id = (ou, v, prefixe) => { if (typeof v !== 'string' || !v.startsWith(prefixe) || !/^[A-Za-z0-9-]+$/.test(v)) non(ou, `identifiant attendu : ${prefixe}…`); if (ids.has(v)) non(ou, `identifiant en double ${v}`); ids.add(v) }
const BLOCS = ['titre', 'p', 'formule', 'retenir', 'liste', 'exercice']

for (const f of readdirSync('contenu').filter((x) => x.endsWith('.json')).sort()) {
  let l; try { l = lire(`contenu/${f}`) } catch (e) { non(f, `JSON illisible (${e.message})`); continue }
  const m = matieres.get(l.matiere)
  if (!m || f !== `${l.matiere}.json`) { non(f, 'matière inconnue, ou nom de fichier différent'); continue }
  const chapitres = new Map(m.modules.flatMap((x) => x.chapitres).map((c) => [c.id, c]))
  const place = (ou, c) => { if (c !== undefined && !chapitres.has(c)) non(ou, `chapitre inconnu ${c}`) }
  for (const x of l.fiches ?? []) {
    const ou = `${f} > ${x.id}`
    id(ou, x.id, `${m.id}--f-`); place(ou, x.chapitre); texte(ou, x.titre, 4)
    if (!Array.isArray(x.blocs) || x.blocs.length < 4) { non(ou, 'au moins 4 blocs'); continue }
    x.blocs.forEach((b, i) => {
      const o = `${ou} bloc ${i + 1}`
      if (!BLOCS.includes(b.t)) return non(o, `type inconnu ${b.t}`)
      if (b.t === 'formule') formule(o, b.texte ?? ''); else if (b.t === 'liste') (b.items?.length ? b.items : [undefined]).forEach((t) => texte(o, t)); else if (b.t === 'exercice') { texte(o, b.enonce, 10); texte(o, b.corrige, 5) } else texte(o, b.texte)
    })
    if (!x.blocs.some((b) => b.t === 'exercice')) non(ou, 'au moins un exercice corrigé')
    x.ressource = `r-${x.id}`
    fiches.push({ id: x.ressource, titre: x.titre, type: 'course', classes: [m.classe], matieres: [m.id], chapitres: x.chapitre ? [x.chapitre] : [], auteur: 'NekaLycee', source: 'independent_educational', acces: 'free', corrige: 'oui', controle: x.redige_le ?? ref.verifie_le, interne: x.id, demo: true, octets: Buffer.byteLength(JSON.stringify(x)) })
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
    quiz.push({ id: x.id, titre: x.titre, matiere: m.id, ...(x.chapitre && { chapitre: x.chapitre }), questions: x.questions?.length ?? 0 })
  }
  for (const x of l.sujets ?? []) {
    const ou = `${f} > ${x.id}`
    id(ou, x.id, `${m.id}--s-`); texte(ou, x.titre, 4)
    const attendu = m.classe.startsWith('TERM') ? ['Sujet d’entraînement'] : ['Devoir', 'Composition']
    if (!attendu.includes(x.type)) non(ou, `type attendu : ${attendu.join(' ou ')}`)
    if (!(x.exercices?.length >= 1)) { non(ou, 'au moins un exercice'); continue }
    x.exercices.forEach((e, i) => {
      const o = `${ou} exercice ${i + 1}`
      texte(o, e.titre, 3); texte(o, e.enonce, 5); if (e.formule !== undefined) formule(o, e.formule)
      if (!(e.questions?.length >= 1)) return non(o, 'au moins une question')
      e.questions.forEach((q, j) => { texte(`${o} question ${j + 1}`, q.enonce, 5); if (!(q.corrige?.length >= 1)) return non(`${o} question ${j + 1}`, 'corrigé absent'); q.corrige.forEach((t) => texte(`${o} question ${j + 1}`, t)); q.id = `e${i + 1}q${j + 1}` })
      e.id = `e${i + 1}`
    })
    sujets.push({ id: x.id, titre: x.titre, type: x.type, matiere: m.nom, classes: [m.classe], exercices: x.exercices })
  }
}
if (erreurs.length) { console.error(`${erreurs.length} erreur(s) :\n${erreurs.map((e) => `  ${e}`).join('\n')}`); process.exit(1) }
writeFileSync('src/data/contenu.index.json', JSON.stringify({ fiches, quiz }) + '\n')
writeFileSync('src/data/contenu.sujets.json', JSON.stringify(sujets) + '\n')
const vides = ref.matieres.filter((m) => !fiches.some((x) => x.matieres.includes(m.id)))
console.log(`${fiches.length} fiches, ${quiz.length} quiz, ${sujets.length} sujets. Matières sans fiche rédigée : ${vides.length} sur ${ref.matieres.length}.`)
if (process.argv.includes('--manques')) vides.forEach((m) => console.log('  ', m.id))

// Produit supabase/seed.sql à partir de src/data/referentiel.json.
// Usage : node supabase/generer-seed.mjs   (déterministe : mêmes données, mêmes identifiants)
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const ici = (p) => new URL(p, import.meta.url)
const ref = JSON.parse(readFileSync(ici('../src/data/referentiel.json'), 'utf8'))
const bac = JSON.parse(readFileSync(ici('../src/data/epreuves.json'), 'utf8'))
const PAYS = ref.pays
const uuid = (cle) => {
  const h = createHash('sha256').update(`nekalycee:${cle}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}
const q = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replaceAll("'", "''")}'`)
const slug = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const tables = new Map()
const ajouter = (table, colonnes, ligne) => {
  if (!tables.has(table)) tables.set(table, { colonnes, lignes: new Map() })
  tables.get(table).lignes.set(ligne[0], ligne)
}

// Textes officiels relus au Journal officiel. L'approbation du référentiel reste une décision humaine : tout est en brouillon.
const DECRET = 'https://sgg-mali.ml/JO/2011/mali-jo-2011-25.pdf'
const SOURCE = ['id', 'country_code', 'source_class', 'authenticity', 'title', 'organisation', 'url', 'verification', 'last_checked_at', 'notes']
ajouter('sources', SOURCE, [uuid(`source:${DECRET}`), PAYS, 'official', 'original', 'Journal officiel du Mali n° 25, décret 2011-234/P-RM', 'Secrétariat général du Gouvernement du Mali', DECRET, 'document_checked', ref.verifie_le, 'Séries de 11e et de 12e'])
ajouter('sources', SOURCE, [uuid(`source:${bac.texte.url}`), PAYS, 'official', 'original', bac.texte.titre, 'Secrétariat général du Gouvernement du Mali', bac.texte.url, 'document_checked', bac.texte.controle, bac.texte.reserve])

const systeme = uuid('systeme:ESG'), version = uuid('version:2026-brouillon')
ajouter('education_systems', ['id', 'country_code', 'code', 'name'], [systeme, PAYS, 'ESG', 'Enseignement secondaire général'])
ajouter('curriculum_versions', ['id', 'country_code', 'system_id', 'label', 'source_id', 'status'], [version, PAYS, systeme, `Recensement du ${ref.verifie_le}, non authentifié`, uuid(`source:${DECRET}`), 'draft'])

const NIVEAUX = [['10E', '10e année', 1], ['11E', '11e année', 2], ['TERM', 'Terminale', 3]]
for (const [code, nom, ordre] of NIVEAUX) ajouter('levels', ['id', 'country_code', 'system_id', 'code', 'original_label', 'sort_order'], [uuid(`niveau:${code}`), PAYS, systeme, code, nom, ordre])
for (const c of ref.classes) ajouter('tracks', ['id', 'country_code', 'level_id', 'code', 'original_label', 'label_verified'], [uuid(`serie:${c.id}`), PAYS, uuid(`niveau:${c.niveau}`), c.code, c.nom, false])

for (const m of ref.matieres) {
  const code = slug(m.nom)
  ajouter('subjects', ['id', 'country_code', 'code', 'original_label'], [uuid(`matiere:${code}`), PAYS, code, m.nom])
  for (const url of m.sources.filter((u) => u !== bac.texte.url)) {
    const copie = m.nature === 'copie_programme'
    ajouter('sources', SOURCE, [uuid(`source:${url}`), PAYS, 'community', copie ? 'rehosted_copy' : 'unknown', copie ? `Copie d'un programme : ${m.nom}` : `Page consultée : ${new URL(url).hostname.replace('www.', '')}`, new URL(url).hostname.replace('www.', ''), url, copie ? 'document_checked' : 'page_checked', ref.verifie_le, null])
  }
  // Coefficient et durée : arrêté de 2014 seulement. Rien quand une matière porte deux épreuves (SVT en TSExp).
  const ep = (bac.series[m.classe] ?? []).filter((e) => e.matiere === m.id)
  const e = ep.length === 1 ? ep[0] : null
  ajouter('track_subjects', ['id', 'country_code', 'curriculum_version_id', 'track_id', 'subject_id', 'coefficient', 'exam_duration_minutes', 'exam_facts_source_id', 'coverage'],
    [uuid(`serie-matiere:${m.id}`), PAYS, version, uuid(`serie:${m.classe}`), uuid(`matiere:${code}`), e?.coefficient ?? null, e?.minutes ?? null, e ? uuid(`source:${bac.texte.url}`) : null, m.modules.length ? 'partial' : 'labels_only'])
  m.modules.forEach((mo, i) => {
    if (!m.sources.length) throw new Error(`Module sans source : ${mo.id}`)
    ajouter('modules', ['id', 'country_code', 'track_subject_id', 'stable_key', 'original_label', 'sort_order', 'source_id'], [uuid(`module:${mo.id}`), PAYS, uuid(`serie-matiere:${m.id}`), mo.id, mo.titre, i + 1, uuid(`source:${m.sources[0]}`)])
    mo.chapitres.forEach((ch, j) => {
      const COL = ['id', 'country_code', 'module_id', 'parent_id', 'stable_key', 'original_label', 'sort_order']
      ajouter('chapters', COL, [uuid(`chapitre:${ch.id}`), PAYS, uuid(`module:${mo.id}`), null, ch.id, ch.titre, j + 1])
      ch.themes.forEach((t, k) => ajouter('chapters', COL, [uuid(`theme:${ch.id}:${k + 1}`), PAYS, uuid(`module:${mo.id}`), uuid(`chapitre:${ch.id}`), `${ch.id}--${k + 1}`, t, k + 1]))
    })
  })
}

const ordre = ['sources', 'education_systems', 'curriculum_versions', 'levels', 'tracks', 'subjects', 'track_subjects', 'modules', 'chapters']
let sql = `-- Fichier produit par supabase/generer-seed.mjs, ne pas modifier à la main.
-- Recensement provisoire : aucun programme n'est authentifié, la version reste en brouillon.
begin;
insert into countries (code, name, is_open) values ('ML', 'Mali', true) on conflict (code) do nothing;\n`
for (const t of ordre) {
  const { colonnes, lignes } = tables.get(t)
  sql += `\ninsert into ${t} (${colonnes.join(', ')}) values\n${[...lignes.values()].map((l) => `  (${l.map(q).join(', ')})`).join(',\n')}\non conflict (id) do nothing;\n`
}
writeFileSync(ici('./seed.sql'), sql + '\ncommit;\n')
console.log(ordre.map((t) => `${t} ${tables.get(t).lignes.size}`).join(', '))
